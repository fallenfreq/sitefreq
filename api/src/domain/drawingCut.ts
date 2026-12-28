// A page drawn ahead of time is stored as its frame and its part (T-279, rule 4): the frame marks
// where its page goes with two comments, and the drawing is cut there. The frame keeps both marks
// with nothing between; the part is what lay between. Joining puts the part back between them, so
// the join gives back exactly what was drawn. Plain code, so the drawing realm and the server run it
// alike (`@sitefreq/api/drawingCut`).

/** The text of the comment before where the frame's page goes. */
export const PAGE_START_MARK = 'sf-page'
/** The text of the comment after it. */
export const PAGE_END_MARK = '/sf-page'

/** The text of the comment a drawing ends with when it's served, last in the app's element: seen as
 * a comment there, it shows the drawing leaves nothing open (a tag, a comment, a text area) to
 * swallow what follows it. */
export const DRAWING_END_MARK = 'sf-drawing-end'

const START = `<!--${PAGE_START_MARK}-->`
const END = `<!--${PAGE_END_MARK}-->`

/** A drawing cut at its frame's marks. */
export interface CutDrawing {
	/** The drawing with nothing between its marks. */
	frame: string
	/** What was between them. */
	part: string
}

/** The drawing cut at its marks; null unless it has exactly one start mark followed by one end
 * mark. */
export function cutDrawing(html: string): CutDrawing | null {
	const start = html.indexOf(START)
	const end = html.indexOf(END)
	if (start === -1 || end < start + START.length) return null
	if (html.includes(START, start + 1) || html.includes(END, end + 1)) return null
	const partAt = start + START.length
	return { frame: html.slice(0, partAt) + html.slice(end), part: html.slice(partAt, end) }
}

/** The drawing a frame and a part were cut from. By slicing: a replacement's `$&` would expand. */
export function joinDrawing({ frame, part }: CutDrawing): string {
	const partAt = frame.indexOf(START) + START.length
	return frame.slice(0, partAt) + part + frame.slice(partAt)
}

/** The most a frame or a part may be, in UTF-8 bytes: one over it isn't stored, and its page is
 * answered as before. The most a page's content may be, until serving it is measured on a deployed
 * Worker (T-279). */
export const MAX_DRAWING_BYTES = 1_000_000
