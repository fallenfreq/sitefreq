import { type NodePosition } from '#/utils/editor/editorUtils'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { type EditorView } from '@tiptap/pm/view'
import { Extension } from '@tiptap/vue-3'

interface DragHandleOptions {
	shouldShowHandle: (node: ProseMirrorNode, depth: number) => boolean
}

interface DragHandleTarget {
	node: ProseMirrorNode
	pos: NodePosition
	depth: number
}

function findClosestDraggableParent(
	state: EditorView['state'],
	pos: number,
	options: DragHandleOptions,
): DragHandleTarget | null {
	const $pos = state.doc.resolve(pos)

	// Atoms and non-editable NodeViews both resolve just *outside* the node via
	// posAtCoords (the browser can't place a cursor inside contenteditable=false).
	// posAtCoords therefore returns a position at the parent depth, causing the
	// depth walk to miss the node entirely.  Detect the node via $pos.nodeAfter /
	// $pos.nodeBefore before the walk fires and return it through the same
	// shouldShowHandle gate the depth walk uses, so activeDepth is respected
	// uniformly — atoms (image, HR) at deeper depths fall through to the walk
	// and the handle lands on the nearest ancestor that satisfies the cap.
	// Text nodes are isLeaf(→isAtom) but not draggable; hardBreak has
	// selectable:false — both excluded by the guards below.
	const adjacent = $pos.nodeAfter ?? $pos.nodeBefore
	// !isText excludes text nodes; the second clause keeps hardBreak (inline,
	// selectable:false) out while allowing blocks and selectable atoms (image) through.
	if (
		adjacent
		&& !adjacent.isText
		&& (adjacent.isBlock || adjacent.type.spec.selectable !== false)
	) {
		const adjacentDepth = $pos.depth + 1
		if (options.shouldShowHandle(adjacent, adjacentDepth)) {
			const nodePos = ($pos.nodeAfter ? pos : pos - adjacent.nodeSize) as NodePosition
			return { node: adjacent, pos: nodePos, depth: adjacentDepth }
		}
	}

	for (let depth = $pos.depth; depth >= 1; depth--) {
		const node = $pos.node(depth)
		if (options.shouldShowHandle(node, depth)) {
			return { node, pos: $pos.before(depth) as NodePosition, depth }
		}
	}

	return null
}

// Maps the editor's current selection to the position the drag handle should
// target.  Used by FloatingToolbar so the toolbar resolves to the same node
// a hover over it would (blockAt: posAtCoords + the same depth/adjacent walk).
function resolveDragHandleTargetFromSelection(
	state: EditorView['state'],
	options: DragHandleOptions,
): DragHandleTarget | null {
	const { selection } = state
	// Non-leaf NodeSelection's anchor sits before the node at the parent depth;
	// pushing one step inside lets the depth walk land at the node itself.
	// Everything else (TextSelection, leaf NodeSelection, AllSelection) goes
	// through the adjacent check, but for a cursor beside a piece of its line (an
	// icon): it's in the line, as the breadcrumbs say, not on the piece.
	const startPos =
		selection instanceof NodeSelection && !selection.node.isLeaf
			? selection.from + 1
			: selection.anchor
	return findClosestDraggableParent(state, startPos, {
		...options,
		shouldShowHandle: (node, depth) =>
			!(
				selection instanceof TextSelection
				&& node.isInline
				&& depth > selection.$anchor.depth
			) && options.shouldShowHandle(node, depth),
	})
}

// A table's rows and cells have no block handle: a row has one of its own (TableControls.vue), which
// keeps the heading first, and a cell has no place to go but another's.
const isMovedAsBlock = (node: ProseMirrorNode): boolean =>
	!['row', 'cell', 'header_cell'].includes(String(node.type.spec['tableRole']))

// The block whose handle shows for a point on the screen, if it's over one.
function blockAt(
	view: EditorView,
	point: { left: number; top: number },
	options: DragHandleOptions,
): DragHandleTarget | null {
	const pos = view.posAtCoords(point)
	return pos
		? findClosestDraggableParent(view.state, pos.pos, {
				...options,
				shouldShowHandle: (node, depth) =>
					isMovedAsBlock(node) && options.shouldShowHandle(node, depth),
			})
		: null
}

function findNodeDOM(view: EditorView, pos: number): HTMLElement | null {
	const nodeDOM = view.nodeDOM(pos)
	if (nodeDOM && nodeDOM.nodeType === Node.ELEMENT_NODE) {
		return nodeDOM as HTMLElement
	}
	return null
}

const DragHandle = Extension.create<DragHandleOptions>({
	name: 'dragHandle',

	addOptions() {
		return { shouldShowHandle: (node, depth) => depth === 1 && node.isBlock }
	},
})

export { blockAt, DragHandle, findNodeDOM, isMovedAsBlock, resolveDragHandleTargetFromSelection }
export type { DragHandleOptions, DragHandleTarget }
