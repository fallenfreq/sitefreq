// Root and Dark installed from their files: a new site's design, set up by its deploy (T-361) or else
// the first admin to open it (T-181), the reset seed's, and a newer release an admin switches to
// (T-232). Each goes through an install's check and is stored as any theme is; its caller brings the
// site's calls, or a database.
//
// Plain code, so an admin's browser runs it too (`@sitefreq/api/platformInstall`, loaded only to set
// a site up, or to build or install one of its releases).
import { type EnabledTheme, isSameRelease } from './enabledList.js'
import { platformThemeFiles } from './platformThemes.js'
import { type InstallReads, checkThemeInstall } from './themeInstall.js'
import { type ThemeRows, themeRowsOf } from './themeRows.js'

export type { InstallReads } from './themeInstall.js'

/** What an install asks of the site it's on: its reads, and storing a checked release. */
export interface InstallCalls extends InstallReads {
	storeRelease: (checked: { rows: ThemeRows; madeFromVersion: number }) => Promise<unknown>
}

/** Installs a theme file of ours, off, and returns its release's id; one already installed is left.
 * Anything the check says of it is a fault in the file, a warning too. */
export async function installOurTheme(file: unknown, calls: InstallCalls): Promise<string> {
	const check = await checkThemeInstall(file, calls)
	if (check.state === 'alreadyInstalled') return check.releaseId
	const faults = check.state === 'refused' ? check.reasons : check.warnings
	if (check.state === 'refused' || faults.length > 0)
		throw new Error(
			`The theme file isn't clean:\n${faults.map(({ piece, cause }) => `${piece}: ${cause}`).join('\n')}`,
		)
	await calls.storeRelease(check)
	return check.releaseId
}

/** Installs this release's Root and Dark, and returns their releases' ids in the order a new site has
 * them on: Root first, as the main theme. */
export async function installPlatformThemes(calls: InstallCalls): Promise<string[]> {
	const releaseIds: string[] = []
	// A parent before its child.
	for (const { file } of platformThemeFiles()) releaseIds.push(await installOurTheme(file, calls))
	return releaseIds
}

// The file of a release this Sitefreq brings (platformReleases.ts).
function fileOf(release: EnabledTheme) {
	const { themeId, version } = release
	const found = platformThemeFiles().find(({ file }) =>
		isSameRelease({ themeId: file.id, version: file.version }, release),
	)
	if (!found) throw new Error(`Sitefreq brings no release ${version} of the theme ${themeId}`)
	return found.file
}

/** The rows of a release this Sitefreq brings, to build from with nothing installed. Their ids are
 * their own, not those it has or would get installed. */
export function platformReleaseRows(release: EnabledTheme): ThemeRows {
	const made = themeRowsOf(fileOf(release))
	if ('findings' in made) throw new Error("One of Sitefreq's own theme files can't become rows")
	return made.rows
}

/** Installs a release this Sitefreq brings, off, and returns its id. A child's parent goes first. */
export const installPlatformRelease = (release: EnabledTheme, calls: InstallCalls) =>
	installOurTheme(fileOf(release), calls)
