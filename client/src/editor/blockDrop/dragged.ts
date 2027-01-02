import { selectedToMove } from '#/editor/extensions/multiSelect'
import { nodeAt, nodeSelectionPos, type NodePosition } from '#/utils/editor/editorUtils'
import { isiOS, isMacOS } from '@tiptap/core'
import { Fragment, type Schema } from '@tiptap/pm/model'
import { NodeSelection } from '@tiptap/pm/state'
import { type EditorView } from '@tiptap/pm/view'
import { type DraggedBlocks } from './placeAt'

// What's being dragged over the page.

// On the handle's drag when it's of the blocks selected together, which the selection then names.
const OF_SELECTED = 'ofSelectedTogether'

/** What the handle puts in `view.dragging`, for a drag of these blocks: one, or those selected
 *  together. Like ProseMirror's own for a block dragged by itself, which then follows the block as the
 *  page changes, as the selection follows its blocks. */
export const handleDrag = (view: EditorView, blocks: NodePosition[], pos: NodePosition) => {
	const node = NodeSelection.create(view.state.doc, pos)
	const drag = { slice: node.content(), move: true }
	return blocks.length > 1 ? { ...drag, [OF_SELECTED]: true } : { ...drag, node }
}

/** Whether a drag copies, by the key each system copies with: ProseMirror's own rule, which it
 *  doesn't share and the line needs before the drop. */
export const isCopying = (event: DragEvent): boolean =>
	isMacOS() || isiOS() ? event.altKey : event.ctrlKey

/** The page's blocks being dragged whole: by the handle, or one by itself, such as a picture. Null for
 *  text, and for anything from outside the page. */
const blocksDragged = (view: EditorView): NodePosition[] | null => {
	const { dragging, state } = view
	if (!dragging) return null
	if (OF_SELECTED in dragging) return selectedToMove(state)
	// ProseMirror leaves the block out for one already selected.
	const noted = 'node' in dragging ? dragging.node : null
	const selection = noted instanceof NodeSelection ? noted : state.selection
	return selection instanceof NodeSelection && selection.node.isBlock
		? [nodeSelectionPos(selection)]
		: null
}

/** A picture on its way in, from a file. */
export const newPicture = (schema: Schema): DraggedBlocks | null => {
	const picture = schema.nodes['image']?.create()
	return picture ? { content: Fragment.from(picture), blocks: [], isCopy: false } : null
}

/** The page's blocks a drag is moving or copying, or null when it has none. */
export const pageBlocksOver = (view: EditorView, event: DragEvent): DraggedBlocks | null => {
	const blocks = blocksDragged(view)
	if (!blocks) return null
	const { doc } = view.state
	const content = Fragment.fromArray(blocks.map((pos) => nodeAt(doc, pos)))
	return { content, blocks, isCopy: isCopying(event) }
}

/** The whole blocks a drag would put in the page: its own, or a file's picture. Null when it's text. */
export const draggedOver = (view: EditorView, event: DragEvent): DraggedBlocks | null => {
	const isFile = !view.dragging && event.dataTransfer?.types.includes('Files')
	return isFile ? newPicture(view.state.schema) : pageBlocksOver(view, event)
}
