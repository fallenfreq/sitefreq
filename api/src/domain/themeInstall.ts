// The one check a theme file goes through before it's installed (T-180's Part 3), in one order,
// whoever installs it: made on a newer platform, already installed, today's form, its rows, its
// author, parent and version, its parent, then the build's own pass over it. It refuses only what's
// broken or unsafe; what's untidy is a warning (each finding's severity, buildWarnings.ts). It
// stores nothing: its caller does, from the design's version it was checked against.
//
// Plain code, run in an admin's browser or a command, never on the server, which can't afford it on
// the free plan (T-201's "Where it runs is the caller's choice"), so its caller brings its reads.
import semver from 'semver'
import { z } from 'zod'
import { LAST_CHANGE_FOR_THEMES, PLATFORM_VERSION } from '../version.js'
import { BuildStop } from './buildErrors.js'
import { type Finding, severityOf } from './buildWarnings.js'
import { COLLAPSE_THRESHOLDS } from './collapseThresholdDefaults.js'
import { stylesheetPass } from './stylesheetBuilder.js'
import { MAX_STYLESHEET_BYTES } from './stylesheetLimit.js'
import { type ThemeFile, releaseVersion, themeId } from './themeFile.js'
import { madeOn, toTodaysThemeFile } from './themeFileFormats.js'
import { interfaceChange, themeInterfaceOf } from './themeInterface.js'
import { type ThemePieces, themePieces } from './themePieces.js'
import { type ThemeRows, themeRowsOf } from './themeRows.js'

/** An installed release of a theme. */
export interface InstalledRelease {
	id: string
	version: string
	name: string
	activationClass: string | null
}

/** A theme as it's installed: what never changes about it, and its releases. */
export interface InstalledTheme {
	author: string | null
	parentThemeId: string | null
	releases: InstalledRelease[]
}

/** The design's version, read first, and the theme asked for, if any release of it is installed. */
export interface InstallState {
	version: number
	theme?: InstalledTheme
}

/** The reads the check needs, of the site it's installed on. */
export interface InstallReads {
	installState: (themeId: string) => Promise<InstallState>
	releaseRows: (releaseIds: string[]) => Promise<ThemeRows>
}

/** What's said of one piece of a theme: the piece in the author's words, and why. */
export interface InstallNote {
	piece: string
	cause: string
}

/** What the check says: refused, with every reason found; installed already; or ready to store,
 * with its rows, its warnings, and the design's version it was checked against. Installed or
 * ready, its release's id. */
export type InstallCheck =
	| { state: 'refused'; reasons: InstallNote[] }
	| { state: 'alreadyInstalled'; releaseId: string; message: string }
	| {
			state: 'ready'
			releaseId: string
			rows: ThemeRows
			warnings: InstallNote[]
			madeFromVersion: number
	  }

const THE_THEME = 'the theme'
const refused = (cause: string, piece = THE_THEME): InstallCheck => ({
	state: 'refused',
	reasons: [{ piece, cause }],
})
const noteOf = ({ piece, cause }: Finding): InstallNote => ({ piece, cause })

// A version as a person says it: 3.0, or 3.0.1.
const said = (version: string) => version.replace(/\.0$/, '')

// The file's ID and version, read before its schema.
const idAndVersion = z.object({ id: themeId, version: releaseVersion })

/** Checks a theme file, given as its JSON, for installing on the site the reads read. */
export async function checkThemeInstall(json: unknown, reads: InstallReads): Promise<InstallCheck> {
	const made = madeOn(json)
	if (made !== undefined && semver.gt(made, PLATFORM_VERSION))
		return refused(
			`It needs Sitefreq ${said(made)} or later. Update the platform, then install it`,
		)

	// By ID and version alone, as a published version's contents never change (T-204).
	const named = idAndVersion.safeParse(json)
	const state = named.success ? await reads.installState(named.data.id) : undefined
	const installed =
		named.success
		&& state?.theme?.releases.find(({ version }) => version === named.data.version)
	if (installed)
		return {
			state: 'alreadyInstalled',
			releaseId: installed.id,
			message: `Version ${installed.version} of this theme is already installed. A changed file needs a new version`,
		}

	const { madeBeforeLastChange, read } = toTodaysThemeFile(json)
	if (madeBeforeLastChange !== undefined)
		return refused(
			`It was made on Sitefreq ${said(madeBeforeLastChange)}, before the last change to what themes can use (${said(LAST_CHANGE_FOR_THEMES)}). Installing such a theme comes later`,
		)
	if ('issues' in read)
		return {
			state: 'refused',
			reasons: read.issues.map(({ path, message }) => ({
				piece: path.length > 0 ? path.join('.') : 'the file',
				cause: message,
			})),
		}
	const { file } = read
	if (file.parent?.id === file.id) return refused('It names itself as its parent')
	if (state === undefined) throw new Error("A file's schema reads its ID and version")

	const madeRows = themeRowsOf(file)
	if ('findings' in madeRows) return { state: 'refused', reasons: madeRows.findings.map(noteOf) }
	const { rows } = madeRows
	const [release] = rows.releaseRows
	if (!release) throw new Error('A file makes one release')

	const against = state.theme && (await againstInstalled(file, rows, state.theme, reads))
	if (against && against.length > 0) return { state: 'refused', reasons: against }

	const parent = file.parent && (await parentRelease(file.parent, file, reads))
	if (parent && 'refused' in parent) return refused(parent.refused)

	if (file.class === undefined)
		return refused('It has no `class`, which its rules and the pages using it are written with')
	const found = findingsOf(file, rows, parent?.rows)
	if ('refused' in found) return refused(found.refused)
	const errors = found.findings.filter((finding) => severityOf(finding) === 'error')
	if (errors.length > 0) return { state: 'refused', reasons: errors.map(noteOf) }
	return {
		state: 'ready',
		releaseId: release.id,
		rows,
		warnings: found.findings.map(noteOf),
		madeFromVersion: state.version,
	}
}

// ─── Against the theme as it's installed ─────────────────────────────────

const piecesOf = (rows: ThemeRows): ThemePieces => {
	const [pieces] = themePieces(
		rows,
		rows.releaseRows.map(({ id }) => id),
	)
	if (!pieces) throw new Error('These rows hold no release')
	return pieces
}

// Its author and parent never change, and its version rises from the newest release below it by at
// least what changed for the themes and pages relying on it (T-204). A release above it isn't
// compared: an accepted limit (T-180).
async function againstInstalled(
	file: ThemeFile,
	rows: ThemeRows,
	installed: InstalledTheme,
	reads: InstallReads,
): Promise<InstallNote[]> {
	const reasons: InstallNote[] = []
	const refuse = (cause: string) => reasons.push({ piece: THE_THEME, cause })
	const by = (author: string | null) => (author === null ? 'has no author' : `is by ${author}`)
	const on = (parent: string | null) =>
		parent === null ? 'is built on no theme' : `is built on ${parent}`
	const author = file.author ?? null
	const parent = file.parent?.id ?? null
	if (author !== installed.author)
		refuse(
			`The installed theme with this ID ${by(installed.author)}, and this one ${by(author)}: a theme's author never changes`,
		)
	if (parent !== installed.parentThemeId)
		refuse(
			`The installed theme with this ID ${on(installed.parentThemeId)}, and this one ${on(parent)}: a theme built on another parent is a new theme, with its own ID`,
		)
	if (reasons.length > 0) return reasons

	const [before] = installed.releases
		.filter(({ version }) => semver.lt(version, file.version))
		.toSorted((a, b) => semver.rcompare(a.version, b.version))
	if (!before) return []
	const was = themeInterfaceOf(piecesOf(await reads.releaseRows([before.id])))
	const change = interfaceChange(was, themeInterfaceOf(piecesOf(rows)))
	if (change === 'neither') return []
	const least = semver.inc(before.version, change)
	if (least === null) throw new Error(`${before.version} isn't a version`)
	if (semver.lt(file.version, least))
		refuse(
			change === 'major'
				? `Version ${file.version} takes away or changes a part, a made property or the class that ${before.version} had, which themes and pages rely on: that's ${least} or later`
				: `Version ${file.version} adds a part or made property that ${before.version} hadn't: that's ${least} or later`,
		)
	return reasons
}

// ─── Its parent ──────────────────────────────────────────────────────────

// The newest installed release of the parent it works with, on or off, as its rows; or why there
// isn't one it can be built on.
async function parentRelease(
	{ id, versions }: NonNullable<ThemeFile['parent']>,
	file: ThemeFile,
	reads: InstallReads,
): Promise<{ rows: ThemeRows } | { refused: string }> {
	const { theme } = await reads.installState(id)
	const releases = (theme?.releases ?? []).toSorted((a, b) =>
		semver.rcompare(a.version, b.version),
	)
	const name = releases[0]?.name ?? `the theme ${id}`
	const newest = releases.find(({ version }) => semver.satisfies(version, versions))
	if (!theme || !newest)
		return {
			refused: `It's built on ${name}, and no release of it in ${versions} is installed: install one first`,
		}
	if (theme.parentThemeId !== null)
		return {
			refused: `It's built on ${name}, which is itself built on another theme: a theme is built on a main theme`,
		}
	if (file.class !== undefined && newest.activationClass === file.class)
		return {
			refused: `Its class, ${file.class}, is its parent's too, and two themes that are on can't share one`,
		}
	return { rows: await reads.releaseRows([newest.id]) }
}

// ─── The build's pass ────────────────────────────────────────────────────

const together = (a: ThemeRows, b: ThemeRows): ThemeRows => ({
	themeRows: [...a.themeRows, ...b.themeRows],
	releaseRows: [...a.releaseRows, ...b.releaseRows],
	partRows: [...a.partRows, ...b.partRows],
	ruleRows: [...a.ruleRows, ...b.ruleRows],
	classRows: [...a.classRows, ...b.classRows],
	settingRows: [...a.settingRows, ...b.settingRows],
	madeRows: [...a.madeRows, ...b.madeRows],
	parentMadeRows: [...a.parentMadeRows, ...b.parentMadeRows],
	partReads: [...a.partReads, ...b.partReads],
	parentPartReads: [...a.parentPartReads, ...b.parentPartReads],
	tokenReads: [...a.tokenReads, ...b.tokenReads],
	specPartReads: [...a.specPartReads, ...b.specPartReads],
})

// What the pass finds in the file, alone or after its parent's release; or why it stopped. Its
// widths are the platform's own, as nothing it finds depends on them.
function findingsOf(
	file: ThemeFile,
	rows: ThemeRows,
	parentRows: ThemeRows | undefined,
): { findings: Finding[] } | { refused: string } {
	const themeRows = parentRows ? together(parentRows, rows) : rows
	try {
		const { findings } = stylesheetPass({
			releaseIds: themeRows.releaseRows.map(({ id }) => id),
			themeRows,
			collapseThresholds: COLLAPSE_THRESHOLDS,
		})
		return { findings: findings.filter(({ themeId }) => themeId === file.id) }
	} catch (error) {
		if (!(error instanceof BuildStop)) throw error
		if (error.kind === 'tooLarge')
			return {
				refused: `It makes the stylesheet too large: at most ${MAX_STYLESHEET_BYTES / 1000} KB is stored`,
			}
		// The first theme's class: a parent's, as the file's own is read by its schema.
		return { refused: `The installed release of its parent can't be built. ${error.message}` }
	}
}
