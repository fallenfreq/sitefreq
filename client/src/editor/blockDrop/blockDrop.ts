import { askMultiSelect, moveBlocks } from '#/editor/extensions/multiSelect'
import { NodeSelection, Plugin, type Transaction } from '@tiptap/pm/state'
import { type EditorView } from '@tiptap/pm/view'
import { Extension } from '@tiptap/vue-3'
import { pageBlocksOver } from './dragged'
import { dropLine } from './dropLine'
import { placeAt, textPlaceAt, type DraggedBlocks } from './placeAt'

interface BlockDropOptions {
	/** Called just before a drop changes the page, with how deep in the page what's dropped will be,
	 *  so the toolbar can follow it there. */
	onDrop: (depth: number) => void
}

/** The page's blocks let go at a point, moved or copied there, with the first selected whole so the
 *  toolbar follows it. Null when they go nowhere. */
const dropBlocks = (
	view: EditorView,
	event: DragEvent,
	dragged: DraggedBlocks,
): Transaction | null => {
	const place = placeAt(view, event, dragged)
	if (!place) return null
	const { tr } = view.state
	const at = dragged.isCopy ? place.from : moveBlocks(tr, dragged.blocks, place)
	if (dragged.isCopy) tr.insert(at, place.content)
	tr.setSelection(NodeSelection.create(tr.doc, at))
	return dragged.blocks.length > 1 ? askMultiSelect(tr, { action: 'clear' }) : tr
}

/** What's dragged over the page: a line shows where it would go, and blocks let go go there. */
export const BlockDrop = Extension.create<BlockDropOptions>({
	name: 'blockDrop',
	// Before the plugins that drop text: a whole block isn't text to fit in a line.
	priority: 1000,

	addOptions() {
		return {
			onDrop: () => {
				/* The caller's, by .configure(). */
			},
		}
	},

	addProseMirrorPlugins() {
		const { onDrop } = this.options
		return [
			dropLine('drop-line drop-line--page sf-border-accent_ink'),
			new Plugin({
				// An element dragged by itself leaves the page as it's dropped, and then the browser tells
				// no one else the drag has ended. TipTap's paste rules wait to hear it: the next block
				// dropped by its handle, they'd take for another editor's and delete.
				view() {
					const sayEnded = () => window.dispatchEvent(new DragEvent('dragend'))
					window.addEventListener('drop', sayEnded)
					return { destroy: () => window.removeEventListener('drop', sayEnded) }
				},
				props: {
					handleDrop(view, event, slice) {
						const dragged = pageBlocksOver(view, event)
						if (!dragged) {
							// Text: where it goes is only asked here, and it's dropped as usual.
							const at = textPlaceAt(view, event, slice)
							if (at !== null) onDrop(view.state.doc.resolve(at).depth + 1)
							return false
						}
						const tr = dropBlocks(view, event, dragged)
						if (tr) {
							onDrop(tr.selection.$from.depth + 1)
							view.dispatch(tr)
						}
						// The drop is ours even when nothing moves: ProseMirror would put a copy in.
						return true
					},
				},
			}),
		]
	},
})
