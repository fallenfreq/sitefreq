import { knownReleases, type KnownRelease } from '#/services/knownReleases'
import type { SiteThemes } from '#/services/siteThemes'
import { buildInPage, type StylesheetBuild } from '#/services/stylesheetBuild'
import { trpc } from '#/trpc'
import type { EnabledList } from '@sitefreq/api/enabledList'
import { joinedRows } from '@sitefreq/api/joinedRows'
import { isPlatformRelease } from '@sitefreq/api/platformReleases'
import type { StylesheetBuildInput } from '@sitefreq/api/stylesheetBuilder'

/** Builds the stylesheet of these themes, on in this order, on the site as it was read. */
export async function buildThemes(list: EnabledList, themes: SiteThemes): Promise<StylesheetBuild> {
	const known = knownReleases(themes)
	const rows = await Promise.all(
		list.map(({ themeId, version }) => {
			const release = known.find(
				(other) => other.themeId === themeId && other.version === version,
			)
			if (!release) throw new Error("A theme that is on isn't on this site")
			return rowsOf(release)
		}),
	)
	return buildInPage({
		releaseIds: rows.flatMap(({ releaseRows }) => releaseRows.map(({ id }) => id)),
		themeRows: joinedRows(rows),
		collapseThresholds: themes.collapseThresholds,
	})
}

type ThemeRows = StylesheetBuildInput['themeRows']

// A release never changes, so its rows are read once, unless the read failed.
const rowsRead = new Map<string, Promise<ThemeRows>>()
function rowsOf(release: KnownRelease): Promise<ThemeRows> {
	// What Sitefreq brings by its version; the site's own by its row, as one deleted and added again may
	// hold something else.
	const key = isPlatformRelease(release)
		? `${release.themeId} ${release.version}`
		: (release.id ?? '')
	const read =
		rowsRead.get(key)
		?? readRows(release).catch((error: unknown) => {
			rowsRead.delete(key)
			throw error
		})
	rowsRead.set(key, read)
	return read
}

// One this Sitefreq brings is made from its file, installed or not: sending a design's rows is most of
// what the free plan allows a request (T-201).
async function readRows(release: KnownRelease): Promise<ThemeRows> {
	if (isPlatformRelease(release)) {
		const { platformReleaseRows } = await import('@sitefreq/api/platformInstall')
		return platformReleaseRows(release)
	}
	if (release.id === undefined) throw new Error("A release Sitefreq doesn't bring is installed")
	return trpc.siteDesign.releaseRows.query({ releaseIds: [release.id] })
}
