import { type NodePosition } from '#/utils/editor/editorUtils'
import { type Node as PMNode } from '@tiptap/pm/model'
import { type EditorView } from '@tiptap/pm/view'

// Where blocks are on the screen, read from the page as it's drawn, so a site's own layouts and
// columns that have become a stack count as what they look like.

/** A pointer event's place on the screen. */
export type Point = Pick<MouseEvent, 'clientX' | 'clientY'>

export interface BlockBox {
	pos: NodePosition
	box: DOMRect
}

const elementOf = (view: EditorView, pos: NodePosition): HTMLElement | null => {
	const dom = view.nodeDOM(pos)
	return dom instanceof HTMLElement ? dom : null
}

/** A block's box, or null when it has none: one hidden at this width. */
export const boxOf = (view: EditorView, pos: NodePosition): DOMRect | null => {
	const box = elementOf(view, pos)?.getBoundingClientRect()
	return box && (box.width > 0 || box.height > 0) ? box : null
}

/** The blocks directly in a node, given where its content starts, that have a box. */
const boxesIn = (view: EditorView, node: PMNode, start: number): BlockBox[] => {
	const boxes: BlockBox[] = []
	node.forEach((child, offset) => {
		if (!child.isBlock) return
		const pos = (start + offset) as NodePosition
		const box = boxOf(view, pos)
		if (box) boxes.push({ pos, box })
	})
	return boxes
}

/** The blocks directly in a block, or the page's own (null). */
export const boxesInside = (view: EditorView, block: NodePosition | null): BlockBox[] => {
	const { doc } = view.state
	if (block === null) return boxesIn(view, doc, 0)
	const node = doc.nodeAt(block)
	return node ? boxesIn(view, node, block + 1) : []
}

/** A block and those beside it in the block they're in. */
export const siblingBoxes = (view: EditorView, block: NodePosition): BlockBox[] => {
	const $block = view.state.doc.resolve(block)
	return boxesIn(view, $block.parent, $block.start())
}

/** Whether two boxes lie side by side: at the same height, one clear of the other. */
export const areSideBySide = (a: DOMRect, b: DOMRect): boolean =>
	a.top < b.bottom && b.top < a.bottom && (a.right <= b.left || b.right <= a.left)

/** Which way blocks follow each other: down the page, or across it, to the right or, as in a page read
 *  from right to left, to the left. */
export type Flow = 'down' | 'right' | 'left'

export const flowOf = (blocks: BlockBox[]): Flow => {
	for (const [i, { box }] of blocks.entries()) {
		const next = blocks[i + 1]?.box
		if (next && areSideBySide(box, next)) return next.left < box.left ? 'left' : 'right'
	}
	return 'down'
}

/** The box nearest a point: the one it's in, if it's in one. */
export const nearestTo = ({ clientX, clientY }: Point, blocks: BlockBox[]): BlockBox | null => {
	const distance = ({ box }: BlockBox) =>
		Math.hypot(
			Math.max(box.left - clientX, 0, clientX - box.right),
			Math.max(box.top - clientY, 0, clientY - box.bottom),
		)
	return blocks.reduce<BlockBox | null>(
		(nearest, block) => (nearest && distance(nearest) <= distance(block) ? nearest : block),
		null,
	)
}

/** A block's box less its edge and the room it keeps inside: where its content goes. */
export const contentBoxOf = (view: EditorView, block: NodePosition): DOMRect | null => {
	const element = elementOf(view, block)
	const box = boxOf(view, block)
	if (!element || !box) return null
	const style = getComputedStyle(element)
	const taken = (side: 'left' | 'right' | 'top' | 'bottom') =>
		parseFloat(style.getPropertyValue(`padding-${side}`))
		+ parseFloat(style.getPropertyValue(`border-${side}-width`))
	return new DOMRect(
		box.left + taken('left'),
		box.top + taken('top'),
		box.width - taken('left') - taken('right'),
		box.height - taken('top') - taken('bottom'),
	)
}
