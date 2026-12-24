import { STAMP_META } from '@sitefreq/shared/stamp'

// What every design save from a page says of the page.

/** The stamp of this page's build, in its HTML: the server takes a save only from its own release's. */
export const pageStamp = () =>
	document.querySelector(`meta[name="${STAMP_META}"]`)?.getAttribute('content')

/** Who a run of saves is from: an ID of its own, which tells them from anyone else's, and the build's
 * stamp. A save sent again after a lost answer is refused, so read the design again first. */
export const designSaveFrom = (stamp: string) => ({ savedFrom: crypto.randomUUID(), stamp })
