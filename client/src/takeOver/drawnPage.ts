// A page the server answered with its drawing made ahead of time (T-279): the app's element marked
// as server drawn, holding the drawing and then its end mark, and the data it was drawn from in the
// head. The app owns the page's body: whatever of the drawing ended up outside the app's element (a
// stray `</div>` in stored content closes it early) is removed, up to the end mark. Nothing else in
// the body is touched (a browser extension's, Cloudflare's).
import { DRAWING_END_MARK } from '@sitefreq/api/drawingCut'
import type { PublicPageData } from '@sitefreq/api/publicPageReads'
import { PAGE_DATA_ID, SERVER_DRAWN_ATTRIBUTE } from '@sitefreq/shared/pageDocument'
import superjson from 'superjson'

// The drawing's end mark, the first after the app's element starts.
function endMark(app: Element): Comment | null {
	const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_COMMENT)
	walker.currentNode = app
	for (let node = walker.nextNode(); node; node = walker.nextNode())
		if (node instanceof Comment && node.data === DRAWING_END_MARK) return node
	return null
}

/** The data the page in `app` was drawn from, with the page made ready to be taken over; null when
 * `app` holds no drawing to take over. */
export function takeOverDrawnPage(app: Element | null): PublicPageData | null {
	if (!app?.hasAttribute(SERVER_DRAWN_ATTRIBUTE)) return null
	const end = endMark(app)
	const text = document.getElementById(PAGE_DATA_ID)?.textContent
	// Never as the server writes it: drawn again, as any other page is.
	if (!end || !text) {
		app.removeAttribute(SERVER_DRAWN_ATTRIBUTE)
		return null
	}
	if (!app.contains(end))
		for (let node = app.nextSibling; node;) {
			const next = node.nextSibling
			const holdsEnd = node.contains(end)
			node.remove()
			if (holdsEnd) break
			node = next
		}
	end.remove()
	return superjson.parse<PublicPageData>(text)
}

/** Whether the app took over a page drawn ahead of time. */
export const isServerDrawn = (): boolean =>
	document.getElementById('app')?.hasAttribute(SERVER_DRAWN_ATTRIBUTE) ?? false
