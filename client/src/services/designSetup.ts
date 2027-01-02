import { designSaveFrom, installReads } from '#/services/designSaves'
import { trpc } from '#/trpc'

// A new site's design (T-181), when its deploy couldn't set it up (T-361, api/src/node/newSiteSetup.ts):
// the first admin to open the site installs Root and Dark and turns them on, and the stylesheet is
// then built as after any change (stylesheetRebuild.ts). Each step is a save
// of its own, and one done before is left, so a setup that stopped halfway carries on at the next
// visit. The install and the themes' files are loaded only here, so visitors never download them.

/** Installs and turns on a new site's themes, as this page's build (`stamp`). Its stylesheet is then
 * due. */
export async function setUpDesign(stamp: string): Promise<void> {
	const [{ installPlatformThemes }, { PLATFORM_MODES }] = await Promise.all([
		import('@sitefreq/api/platformInstall'),
		import('@sitefreq/api/platformReleases'),
	])
	const save = designSaveFrom(stamp)
	const releaseIds = await installPlatformThemes({
		...installReads,
		storeRelease: (checked) => trpc.siteDesign.installTheme.mutate({ ...save, ...checked }),
	})
	// The design's version, which each install raised.
	const answer = await trpc.siteDesign.rebuildInput.query()
	if (answer.state !== 'new') return
	await trpc.siteDesign.startDesign.mutate({
		...save,
		releaseIds,
		modes: PLATFORM_MODES,
		madeFromVersion: answer.version,
	})
}
