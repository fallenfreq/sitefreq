import { designSaveFrom } from '#/services/designSaves'
import { trpc } from '#/trpc'

// A new site's design (T-181): the first admin to open the site installs Root and Dark and turns them
// on, and the stylesheet is then built as after any change (stylesheetRebuild.ts). Each step is a save
// of its own, and one done before is left, so a setup that stopped halfway carries on at the next
// visit. The install and the themes' files are loaded only here, so visitors never download them.

/** Installs and turns on a new site's themes, as this page's build (`stamp`). Its stylesheet is then
 * due. */
export async function setUpDesign(stamp: string): Promise<void> {
	const { installPlatformThemes } = await import('@sitefreq/api/platformInstall')
	const save = designSaveFrom(stamp)
	const releaseIds = await installPlatformThemes({
		installState: (themeId) => trpc.siteDesign.installState.query({ themeId }),
		releaseRows: (ids) => trpc.siteDesign.releaseRows.query({ releaseIds: ids }),
		storeRelease: (checked) => trpc.siteDesign.installTheme.mutate({ ...save, ...checked }),
	})
	// The design's version, which each install raised.
	const answer = await trpc.siteDesign.rebuildInput.query()
	if (answer.state !== 'new') return
	await trpc.siteDesign.startDesign.mutate({
		...save,
		releaseIds,
		madeFromVersion: answer.version,
	})
}
