import { dropBlocks } from '#/editor/extensions/multiSelect'
import { type NodePosition } from '#/utils/editor/editorUtils'
import type { Node as ProseMirrorNode, Slice } from '@tiptap/pm/model'
import { NodeSelection, Plugin, TextSelection } from '@tiptap/pm/state'
import { dropPoint } from '@tiptap/pm/transform'
import { type EditorView } from '@tiptap/pm/view'
import { Extension } from '@tiptap/vue-3'

// Source pos of an in-flight single-node drag from the unified drag handle.
// Set by the handle's onDragstart, consumed (and cleared) by handleDrop when the
// drop lands inside the editor, or by a window 'dragend' listener if the drop
// went outside.  Mirrors the pendingMultiDrag pattern in multiSelect.ts.
let pendingDrag: { pos: number } | null = null

const setPendingDrag = (pos: number): void => {
	pendingDrag = { pos }
}

const clearPendingDrag = (): void => {
	pendingDrag = null
}

interface DragHandleOptions {
	shouldShowHandle: (node: ProseMirrorNode, depth: number) => boolean
	buildDragSlice?: (
		view: EditorView,
		pos: number,
		event: DragEvent,
	) => { slice: Slice; move: boolean } | null
	// Fired from the plugin's handleDrop, before the drop transaction is
	// dispatched, with the dropped block's depth — wire this to setActiveDepth so
	// the toolbar follows the dragged node when its depth changes on drop.
	onDrop: (depth: number) => void
	// Called from the single-drag branch of handleDrop, BEFORE dispatch.  Wires
	// to clearing isDragging/frozenTargetPos so the handle doesn't render with
	// a stale frozen pos for the brief window between drop and dragend.
	onSingleDropConsumed?: () => void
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
		const noop = () => {
			/* default: caller wires real callbacks via .configure() */
		}
		return {
			shouldShowHandle: (node, depth) => depth === 1 && node.isBlock,
			onDrop: noop,
		}
	},

	addProseMirrorPlugins() {
		const options = this.options
		return [
			new Plugin({
				view() {
					// Single-drag's source-of-truth is the module-scoped pendingDrag.  If the
					// browser releases the drag outside the editor, handleDrop never fires; this
					// window listener guarantees the pending state is cleared.  Mirrors
					// multiSelect.ts's pendingMultiDrag recovery.
					const onWindowDragEnd = () => {
						pendingDrag = null
					}
					window.addEventListener('dragend', onWindowDragEnd)
					return {
						destroy() {
							window.removeEventListener('dragend', onWindowDragEnd)
						},
					}
				},

				props: {
					// Two-branch drop handler.
					//
					// Branch 1 — pendingDrag set (drag started from our unified handle):
					//   we own the entire drop (dropBlocks, multiSelect.ts, as for several
					//   blocks): the block goes where it fits and is selected so the toolbar
					//   follows it.  PM selection was never mutated during the drag, so
					//   toolbar items couldn't shrink mid-drag.
					//
					// Branch 2 — no pendingDrag (external drop, paste, etc.):
					//   non-consuming observer.  Compute the dropped node's new depth from
					//   the drop coords (same path PM uses) and call onDrop synchronously,
					//   so activeDepth is bumped before PM's drop transaction reaches
					//   FloatingToolbar's transaction listener.
					handleDrop(view, event, slice) {
						if (pendingDrag) {
							const source = pendingDrag.pos as NodePosition
							pendingDrag = null
							const tr = dropBlocks(
								view,
								event,
								[source],
								view.dragging?.move === false,
							)
							if (tr) options.onDrop(tr.selection.$from.depth + 1)

							// Clear drag state BEFORE dispatch so the handle, which repositions on
							// every transaction (FloatingDragHandle.vue), sees isDragging=false and
							// resolves its target from the post-drop selection, not the stale
							// frozen source pos that no longer exists after the delete.
							options.onSingleDropConsumed?.()
							view.dragging = null
							if (tr) view.dispatch(tr)
							return true
						}

						const coords = view.posAtCoords({
							left: event.clientX,
							top: event.clientY,
						})
						if (!coords) return false
						const insertPos = dropPoint(view.state.doc, coords.pos, slice)
						if (insertPos === null) return false
						const $insert = view.state.doc.resolve(insertPos)
						const newDepth = $insert.depth + 1
						if (newDepth > 0) options.onDrop(newDepth)
						return false
					},
				},
			}),
		]
	},
})

export {
	blockAt,
	clearPendingDrag,
	DragHandle,
	findNodeDOM,
	isMovedAsBlock,
	resolveDragHandleTargetFromSelection,
	setPendingDrag,
}
export type { DragHandleOptions, DragHandleTarget }
