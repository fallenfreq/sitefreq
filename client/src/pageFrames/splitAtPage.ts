import { FRAME_PAGE_ID } from '@sitefreq/shared/pageFrames'
import type { JSONContent } from '@tiptap/core'

interface SplitFrame {
	/** Its blocks down to the one that is, or holds, a page's place, as a document. */
	toPage: JSONContent
	/** Its blocks below that, as a document; none where there are none. */
	below: JSONContent | null
	/** Whether the page's place is a top-level block itself, not in one. */
	isPageTopLevel: boolean
}

const isBlocks = (content: unknown): content is JSONContent[] =>
	Array.isArray(content) && content.every((block) => typeof block === 'object' && block !== null)

const holdsPage = ({ type, content }: JSONContent): boolean =>
	type === FRAME_PAGE_ID || (isBlocks(content) && content.some(holdsPage))

/** A frame's content split below the block the page is in; null where it has no place for a page. */
export function splitAtPage(frame: unknown): SplitFrame | null {
	if (typeof frame !== 'object' || frame === null || !('content' in frame)) return null
	const { content } = frame
	if (!isBlocks(content)) return null
	const at = content.findIndex(holdsPage)
	if (at === -1) return null
	const below = content.slice(at + 1)
	return {
		toPage: { type: 'doc', content: content.slice(0, at + 1) },
		below: below.length > 0 ? { type: 'doc', content: below } : null,
		isPageTopLevel: content[at]?.type === FRAME_PAGE_ID,
	}
}
