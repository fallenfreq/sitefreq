// Stored drawings hold body content only (T-279, rule 8): the app owns the page's body. So a drawing
// holding any of HTML's metadata content is refused, as is one that leaves something open (a tag, a
// comment, a text area, a quote) that would swallow what follows it. A drawing is checked as it's
// served: joined, and followed by its end mark, which must come out as a comment. Read with Workers'
// HTML reader, which parses as a browser does.
import { DRAWING_END_MARK } from '../domain/drawingCut.js'
import type { FindBodyContentFault } from '../domain/drawings.js'

const END = `<!--${DRAWING_END_MARK}-->`
// Each counts in any namespace: an SVG's script runs and its style styles the whole page, and the
// rest do nothing there, so no drawing needs one. But for an SVG's title, its accessible name.
const METADATA_CONTENT = 'base, link, meta, noscript, script, style, template, title'
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

/** Why a drawing, as served, isn't body content only, or none. */
export const bodyContentFault: FindBodyContentFault = async (drawing) => {
	if (drawing.includes(END)) return { kind: 'holds-end-mark' }
	let element: string | null = null
	let ended = false
	const reader = new HTMLRewriter()
		.on(METADATA_CONTENT, {
			element(found) {
				if (found.tagName === 'title' && found.namespaceURI === SVG_NAMESPACE) return
				element ??= found.tagName
			},
		})
		.onDocument({
			comments(comment) {
				ended = comment.text === DRAWING_END_MARK
			},
		})
	await reader.transform(new Response(drawing + END)).text()
	if (element !== null) return { kind: 'metadata-content', element }
	return ended ? null : { kind: 'open-at-end' }
}
