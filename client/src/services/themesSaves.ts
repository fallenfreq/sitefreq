import { designSaveFrom, installReads, pageStamp } from '#/services/designSaves'
import type { SiteThemes } from '#/services/siteThemes'
import { trpc } from '#/trpc'
import type { EnabledList } from '@sitefreq/api/enabledList'
import type { InstallCalls } from '@sitefreq/api/platformInstall'
import { platformReleases } from '@sitefreq/api/platformReleases'
import type { BuiltStylesheet } from '@sitefreq/api/stylesheetBuilder'

// What the themes page and its bar store. Each is a design save, and one at a time, as they share a
// key (useThemeDraft's isSaving): a second made meanwhile would be from an old version, and refused.
export const themesSaveKey = ['themesSave']

/** Publishes these themes, with the stylesheet built from them, on the site as it was read, and
 * returns the site as it is then. First it installs, off, each release Sitefreq brings that isn't yet,
 * a parent before its child as the list has them. Every save is made from the version the one before
 * it made, so anyone else's in between refuses the rest; an install before that stays, and the next
 * publish finds it. */
export async function publishThemes(
	list: EnabledList,
	themes: SiteThemes,
	built: BuiltStylesheet,
): Promise<SiteThemes> {
	const save = designSaveFrom(pageStamp())
	const releases = [...themes.releases]
	let { version } = themes
	const calls: InstallCalls = {
		...installReads,
		storeRelease: async ({ rows }) => {
			await trpc.siteDesign.installTheme.mutate({ ...save, rows, madeFromVersion: version })
			version++
		},
	}
	const releaseIds: string[] = []
	for (const theme of list) {
		const isIt = (release: EnabledList[number]) =>
			release.themeId === theme.themeId && release.version === theme.version
		let installed = releases.find(isIt)
		if (!installed) {
			const brought = platformReleases.find(isIt)
			if (!brought) throw new Error("A theme that is on isn't on this site")
			const { installPlatformRelease } = await import('@sitefreq/api/platformInstall')
			installed = { ...brought, id: await installPlatformRelease(theme, calls) }
			releases.push(installed)
		}
		releaseIds.push(installed.id)
	}
	await trpc.siteDesign.publishThemes.mutate({
		...save,
		...built,
		releaseIds,
		madeFromVersion: version,
	})
	return {
		...themes,
		releases,
		enabled: [...list],
		version: version + 1,
		warnings: built.warnings,
	}
}

/** Deletes a release that's off, and its theme with its last one, from the version of the design there
 * is now: the server refuses one that's in use. */
export async function deleteRelease(releaseId: string): Promise<void> {
	const { version } = await trpc.siteDesign.themes.query()
	await trpc.siteDesign.deleteRelease.mutate({
		...designSaveFrom(pageStamp()),
		releaseId,
		madeFromVersion: version,
	})
}
