import { blocksToMoveTo, whereBlocksGo, type BlockPlace } from '#/editor/extensions/multiSelect'
import { nodeAt, type NodePosition } from '#/utils/editor/editorUtils'
import { type Fragment, type Node as PMNode, type Slice } from '@tiptap/pm/model'
import { dropPoint } from '@tiptap/pm/transform'
import { type EditorView } from '@tiptap/pm/view'
import {
	boxesInside,
	boxOf,
	contentBoxOf,
	flowOf,
	nearestTo,
	siblingBoxes,
	type Point,
} from './boxes'

// Where something let go at a point on the screen goes. The line that shows it and the drop both ask
// here, so they can't disagree.

/** Whole blocks on their way: the page's own, moved or copied, or new ones (no blocks). */
export interface DraggedBlocks {
	content: Fragment
	blocks: NodePosition[]
	isCopy: boolean
}

/** Beside a block, or in one that holds nothing yet. */
export interface Spot {
	block: NodePosition
	side: 'before' | 'after' | 'inside'
}

export interface DropPlace extends BlockPlace {
	spot: Spot
}

/** The side of a block a point is on: of its middle across the page where the blocks there lie side
 *  by side, of its middle down the page where they're stacked. */
const sideOf = (view: EditorView, block: NodePosition, point: Point): 'before' | 'after' => {
	const box = boxOf(view, block)
	if (!box) return 'before'
	const flow = flowOf(siblingBoxes(view, block))
	if (flow === 'down') return point.clientY < (box.top + box.bottom) / 2 ? 'before' : 'after'
	const isLeft = point.clientX < (box.left + box.right) / 2
	return isLeft === (flow === 'right') ? 'before' : 'after'
}

/** Whether a point is in the room a block keeps at its sides, where the block lies beside others.
 *  That's the block's own: the first or last of a row of Cards has no gap past it to let go in. */
const isAtItsSide = (view: EditorView, block: NodePosition, { clientX }: Point): boolean => {
	if (flowOf(siblingBoxes(view, block)) === 'down') return false
	const content = contentBoxOf(view, block)
	return content !== null && (clientX < content.left || clientX > content.right)
}

/** The innermost block a point is in, or null for the page itself. `inside` is ProseMirror's: the
 *  node there, which can be a piece of a line, such as an icon. */
const blockAround = (doc: PMNode, inside: number): NodePosition | null => {
	if (inside < 0) return null
	const $inside = doc.resolve(inside)
	return ($inside.nodeAfter?.isInline ? $inside.before() : inside) as NodePosition
}

const fitsBeside = (doc: PMNode, block: NodePosition, content: Fragment): boolean => {
	const $block = doc.resolve(block)
	return $block.parent.canReplace($block.index(), $block.index(), content)
}

const isEmptyBox = (node: PMNode): boolean =>
	!node.isLeaf && !node.isTextblock && node.childCount === 0

const spotAt = (view: EditorView, point: Point, content: Fragment): Spot | null => {
	const at = view.posAtCoords({ left: point.clientX, top: point.clientY })
	if (!at) return null
	const { doc } = view.state
	const nearestIn = (block: NodePosition | null) =>
		nearestTo(point, boxesInside(view, block))?.pos ?? null

	const around = blockAround(doc, at.inside)
	let block = around !== null && isAtItsSide(view, around, point) ? around : nearestIn(around)
	if (block === null) {
		if (around === null) return null
		if (isEmptyBox(nodeAt(doc, around))) return { block: around, side: 'inside' }
		block = around
	}
	// An item, a row or a cell is a part of its list or table, which only takes more of them: anything
	// else goes in the part.
	while (!nodeAt(doc, block).type.isInGroup('block') && !fitsBeside(doc, block, content)) {
		const within = nearestIn(block)
		if (within === null) break
		block = within
	}
	return { block, side: sideOf(view, block, point) }
}

const edgeOf = (doc: PMNode, { block, side }: Spot): number => {
	if (side === 'before') return block
	return side === 'inside' ? block + 1 : block + nodeAt(doc, block).nodeSize
}

/** Where whole blocks let go at a point go, or null when they go nowhere: on one of themselves, where
 *  they already are, or where they aren't allowed. */
export const placeAt = (
	view: EditorView,
	point: Point,
	{ content, blocks, isCopy }: DraggedBlocks,
): DropPlace | null => {
	const { doc } = view.state
	const spot = spotAt(view, point, content)
	// Nowhere beside or in one of themselves.
	if (!spot || !blocksToMoveTo(doc, blocks, spot.block)) return null
	const edge = edgeOf(doc, spot)
	const place = whereBlocksGo(doc, content, isCopy ? [] : blocks, edge, edge, (block) =>
		sideOf(view, block, point),
	)
	if (!place) return null
	const { beside } = place
	return {
		...place,
		spot: beside === null ? spot : { block: beside, side: sideOf(view, beside, point) },
	}
}

/** Where text let go at a point goes, as ProseMirror drops it: where the pointer is in the text, or
 *  the nearest place that takes it. Without a slice (something from another page, which can't be read
 *  until it's let go), where the pointer is. */
export const textPlaceAt = (view: EditorView, point: Point, slice: Slice | null): number | null => {
	const at = view.posAtCoords({ left: point.clientX, top: point.clientY })
	if (!at) return null
	return (slice && dropPoint(view.state.doc, at.pos, slice)) ?? at.pos
}
