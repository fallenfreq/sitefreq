import { trpc } from '#/trpc'
import type { InstallReads } from '@sitefreq/api/platformInstall'
import { STAMP_META } from '@sitefreq/shared/stamp'

// What every design save from a page says of the page.

/** The stamp of this page's build, in its HTML: the server takes a save only from its own release's. */
export function pageStamp(): string {
	const stamp = document.querySelector(`meta[name="${STAMP_META}"]`)?.getAttribute('content')
	if (!stamp) throw new Error("This page's HTML has no build stamp")
	return stamp
}

/** Who a run of saves is from: an ID of its own, which tells them from anyone else's, and the build's
 * stamp. A save sent again after a lost answer is refused, so read the design again first. */
export const designSaveFrom = (stamp: string) => ({ savedFrom: crypto.randomUUID(), stamp })

/** What an install's check reads of the site (T-180). */
export const installReads: InstallReads = {
	installState: (themeId) => trpc.siteDesign.installState.query({ themeId }),
	releaseRows: (releaseIds) => trpc.siteDesign.releaseRows.query({ releaseIds }),
}
