// A component block with nothing in it (its `content` is '') draws only parts of its own: a nav, or a
// frame's place for a page. The page's rules for its blocks leave those parts out
// (api/src/domain/css/slLayout.ts), by the mark its box wears in the editor and on a published page.
import type { ComponentData } from '#/config/editor/editorComponents'
import { FRAME_PAGE_ID } from '@sitefreq/shared/pageFrames'

/** Whether blocks or text go in a component's block. */
export const holdsBlocks = ({ content }: Pick<ComponentData, 'content'>): boolean => content !== ''

/** The mark on its box, as an attribute: a page shown in a frame is marked apart, as the page's own
 * document in it has the page's rules again. */
export const ownPartsMark = (data: ComponentData): Record<string, ''> =>
	holdsBlocks(data)
		? {}
		: data.uuid === FRAME_PAGE_ID
			? { 'data-frame-page': '' }
			: { 'data-own-parts': '' }
