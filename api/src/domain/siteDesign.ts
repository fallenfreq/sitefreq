import { findToken } from '@sitefreq/design-system/tokens'
import { asc } from 'drizzle-orm'
import { z } from 'zod'
import { type Db, databaseError, writeTogether } from '../db.js'
import { collapseThresholds } from '../schemas/layout.js'
import { siteDesign, stylesheetPieces } from '../schemas/siteDesign.js'
import { enabledThemes } from '../schemas/theme.js'
import {
	NO_WARNINGS,
	type StoredStop,
	type StoredWarnings,
	storedStop,
	storedWarnings,
} from './buildWarnings.js'
import { COLLAPSE_THRESHOLDS } from './collapseThresholdDefaults.js'
import { listCollapseThresholds } from './collapseThresholds.js'
import { ConflictError } from './errors.js'
import { cutIntoPieces, stylesheetHash } from './storedStylesheet.js'
import type { BuiltStylesheet, StylesheetBuildInput } from './stylesheetBuilder.js'
import { readThemeRows } from './themeRead.js'
import { type EnabledToken, enabledToken } from './themeTokens.js'
import {
	type EnabledChoice,
	enabledListWrites,
	enabledRowsOf,
	installedReleases,
	listEnabledThemes,
	listModeThemes,
	modesOf,
} from './themes.js'

// The site's design read from the tables, as the stylesheet is built from it, and the stored
// stylesheet.

// What a command or the tests build the stylesheet from (buildStylesheet).
export async function readSiteDesign(db: Db): Promise<StylesheetBuildInput> {
	const [enabled, modes, widths] = await Promise.all([
		listEnabledThemes(db),
		listModeThemes(db),
		listCollapseThresholds(db),
	])
	const releaseIds = enabled.map(({ releaseId }) => releaseId)
	return {
		releaseIds,
		modes: modesOf(modes),
		themeRows: await readThemeRows(db, releaseIds),
		collapseThresholds: widths,
	}
}

// The tokens the enabled themes set, as stored with the stylesheet (enabledTokensOf builds them),
// so a request never reads the themes; none while no stylesheet is stored. Each says whether this
// release deprecates it, which the editor leaves out of its options while its classes stay. The
// mark is this release's, so it's added here, not stored: a list stored by the release before reads
// the same, and a token this release has removed is left out.
export async function listEnabledTokens(
	db: Db,
): Promise<(EnabledToken & { deprecated: boolean })[]> {
	const record = await db.select({ tokens: siteDesign.enabledTokens }).from(siteDesign).get()
	const stored = record?.tokens ? z.array(enabledToken).parse(JSON.parse(record.tokens)) : []
	return stored.flatMap((token) => {
		const spec = findToken(token.name)
		return spec ? [{ ...token, deprecated: spec.deprecated }] : []
	})
}

// The stored stylesheet and its hash, or null while none is stored. One batch, so a save can't
// land between the reads and pair one stylesheet's hash with another's pieces.
export async function readStoredStylesheet(db: Db): Promise<{ css: string; hash: string } | null> {
	const [records, pieces] = await db.batch([
		db.select({ hash: siteDesign.stylesheetHash }).from(siteDesign),
		db
			.select({ css: stylesheetPieces.css })
			.from(stylesheetPieces)
			.orderBy(asc(stylesheetPieces.position)),
	])
	const hash = records[0]?.hash
	if (!hash || pieces.length === 0) return null
	return { css: pieces.map(({ css }) => css).join(''), hash }
}

// ─── The rebuild after an update ─────────────────────────────────────────

/** Whether a rebuild is due: the stored stylesheet is this build's, with what it warned about;
 * this build's rebuild of the design as it is stopped, and why; or it's due, with the design to
 * build it from and the design's version it was read at. New, before any of them: no theme is on,
 * so there's nothing to build until the design is started (startDesign). */
export type DesignForRebuild =
	| { state: 'new'; version: number }
	| { state: 'built'; warnings: StoredWarnings }
	| { state: 'stopped'; stop: Pick<StoredStop, 'kind' | 'why'> }
	| { state: 'due'; version: number; input: StylesheetBuildInput }

// The version is read first, with the list and the widths: a save landing before the themes' rows
// are read makes them newer than the version, and storing is then refused (the design record's
// trigger), never stored as built from it. A stop applies to the build and the design's version it
// was stored at, so a new release or any design save makes the rebuild due again, and until then
// the design isn't sent again (each send is about 600 KB and 83 ms of the server's time).
export async function readDesignForRebuild(db: Db, buildStamp: string): Promise<DesignForRebuild> {
	const [records, enabled, modes, widths] = await db.batch([
		db
			.select({
				version: siteDesign.version,
				stamp: siteDesign.stylesheetStamp,
				warnings: siteDesign.stylesheetWarnings,
				stop: siteDesign.buildStop,
			})
			.from(siteDesign),
		db
			.select({ id: enabledThemes.releaseId })
			.from(enabledThemes)
			.orderBy(asc(enabledThemes.position)),
		listModeThemes(db),
		db.select().from(collapseThresholds),
	])
	const record = records[0]
	if (!record) throw new Error('The design record is missing')
	if (enabled.length === 0) return { state: 'new', version: record.version }
	if (record.stamp === buildStamp)
		return { state: 'built', warnings: warningsIn(record.warnings) }
	// A stop is read whole only when this build stored it: another release's may be in a form this
	// one can't read, and is no stop here.
	const stored: unknown = record.stop ? JSON.parse(record.stop) : undefined
	const stop =
		storedStop.pick({ stamp: true }).safeParse(stored).data?.stamp === buildStamp
			? storedStop.parse(stored)
			: undefined
	if (stop && stop.version === record.version)
		return { state: 'stopped', stop: { kind: stop.kind, why: stop.why } }
	const releaseIds = enabled.map(({ id }) => id)
	return {
		state: 'due',
		version: record.version,
		input: {
			releaseIds,
			modes: modesOf(modes),
			themeRows: await readThemeRows(db, releaseIds),
			collapseThresholds: widths,
		},
	}
}

const warningsIn = (stored: string | null): StoredWarnings =>
	stored ? storedWarnings.parse(JSON.parse(stored)) : NO_WARNINGS

// What the design record's trigger says when it refuses a save (its migration,
// `…_site_design_saves_in_order`).
export const DESIGN_MOVED_ON = 'The design was saved somewhere else after you opened it'

/** Who saves, and from which version of the design, as every design save says. */
export interface DesignSave {
	madeFromVersion: number
	/** The tab; none for a command. */
	savedFrom: string | null
	stamp: string
}

/** A stylesheet, its token list, what it says about themes and its warnings, built from the design
 * at `madeFromVersion` by the build with `stamp`, to store. */
export interface StylesheetSave extends BuiltStylesheet, DesignSave {}

// A design save's batch: the record moves to the next version first, so the trigger refuses it if
// the design changed since it was read, and the batch stores nothing.
export async function saveDesign(run: () => Promise<unknown>): Promise<void> {
	try {
		await run()
	} catch (error) {
		const cause = databaseError(error)
		if (cause instanceof Error && cause.message.includes(DESIGN_MOVED_ON))
			throw new ConflictError(DESIGN_MOVED_ON)
		throw error
	}
}

// Stores a stylesheet, with its token list, what it says about themes and its warnings, as a design
// save.
export async function storeStylesheet(db: Db, built: StylesheetSave): Promise<void> {
	const writes = await stylesheetWrites(db, built)
	await saveDesign(() => writeTogether(db, writes))
}

// The writes that store a stylesheet as a design save, the record's first; a stop stored before is
// over.
async function stylesheetWrites(db: Db, built: StylesheetSave) {
	const pieces = cutIntoPieces(built.css)
	const hash = await stylesheetHash(built.css)
	return [
		db.update(siteDesign).set({
			version: built.madeFromVersion + 1,
			madeFromVersion: built.madeFromVersion,
			savedFrom: built.savedFrom,
			stylesheetStamp: built.stamp,
			stylesheetHash: hash,
			enabledTokens: JSON.stringify(built.enabledTokens),
			publishedThemes: JSON.stringify(built.publishedThemes),
			stylesheetWarnings: JSON.stringify(built.warnings),
			buildStop: null,
		}),
		db.delete(stylesheetPieces),
		// One piece a statement: whether D1 counts a bound value towards a statement's size
		// isn't documented (T-201's "One stylesheet per site, stored in D1").
		...pieces.map((css, position) => db.insert(stylesheetPieces).values({ position, css })),
	]
}

/** Why the build with `stamp` stopped, from the design at `madeFromVersion`, to store. */
export interface BuildStopSave extends DesignSave, Pick<StoredStop, 'kind' | 'why'> {}

// Stores why a build stopped, as a small design save, so admins' pages don't build again until the
// design or the release changes. The stored stylesheet stays, and visitors keep it.
export async function storeBuildStop(db: Db, stopped: BuildStopSave): Promise<void> {
	const version = stopped.madeFromVersion + 1
	const stop: StoredStop = { stamp: stopped.stamp, version, kind: stopped.kind, why: stopped.why }
	await saveDesign(() =>
		db.update(siteDesign).set({
			version,
			madeFromVersion: stopped.madeFromVersion,
			savedFrom: stopped.savedFrom,
			buildStop: JSON.stringify(stop),
		}),
	)
}

// ─── A new site's design ─────────────────────────────────────────────────

/** Turns a new site's first themes on, as a design save, with the default widths where it has none:
 * some of its own share a unit, which the defaults might not. Its stylesheet is then due, as any
 * other design's: with the stamp cleared, one left from a list since emptied is built again. */
export async function startDesign(
	db: Db,
	{
		releaseIds,
		modes,
		madeFromVersion,
		savedFrom,
	}: EnabledChoice & Pick<DesignSave, 'madeFromVersion' | 'savedFrom'>,
): Promise<void> {
	const [on, widths, rows] = await Promise.all([
		listEnabledThemes(db),
		listCollapseThresholds(db),
		enabledRowsOf(db, { releaseIds, modes }),
	])
	if (on.length > 0) throw new ConflictError('This site is already set up')
	await saveDesign(() =>
		writeTogether(db, [
			db.update(siteDesign).set({
				version: madeFromVersion + 1,
				madeFromVersion,
				savedFrom,
				stylesheetStamp: null,
			}),
			...enabledListWrites(db, rows),
			...(widths.length === 0
				? [db.insert(collapseThresholds).values([...COLLAPSE_THRESHOLDS])]
				: []),
		]),
	)
}

// ─── The themes page ─────────────────────────────────────────────────────

/** What the themes page works from: the design's version, the themes that are on in order (none on a
 * site not set up yet), the light and the dark one, every installed release, the collapse widths a stylesheet is built with, and
 * what the stored stylesheet's build warned about (none until this release has built it). One batch,
 * so they're the design at that version. */
export async function readSiteThemes(db: Db, buildStamp: string) {
	const [records, enabled, modes, releases, widths] = await db.batch([
		db
			.select({
				version: siteDesign.version,
				stamp: siteDesign.stylesheetStamp,
				warnings: siteDesign.stylesheetWarnings,
			})
			.from(siteDesign),
		listEnabledThemes(db),
		listModeThemes(db),
		installedReleases(db),
		db.select().from(collapseThresholds),
	])
	const [record] = records
	if (!record) throw new Error('The design record is missing')
	const { light, dark } = modesOf(modes)
	return {
		version: record.version,
		enabled: enabled.map(({ themeId, version }) => ({ themeId, version })),
		modes: { light, dark },
		releases,
		collapseThresholds: widths,
		// Another release's may be in a form this one can't read.
		warnings: record.stamp === buildStamp ? warningsIn(record.warnings) : NO_WARNINGS,
	}
}

/** Changes which themes are on, and the light and the dark one, with the stylesheet built from them, as
 * one design save: visitors get all of it or none. */
export async function publishThemes(
	db: Db,
	{ releaseIds, modes, ...built }: StylesheetSave & EnabledChoice,
): Promise<void> {
	const rows = await enabledRowsOf(db, { releaseIds, modes })
	const writes = await stylesheetWrites(db, built)
	await saveDesign(() => writeTogether(db, [...writes, ...enabledListWrites(db, rows)]))
}
