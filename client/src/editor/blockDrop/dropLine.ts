import { type NodePosition } from '#/utils/editor/editorUtils'
import { Plugin } from '@tiptap/pm/state'
import { type EditorView } from '@tiptap/pm/view'
import { areSideBySide, boxOf, contentBoxOf, flowOf, siblingBoxes } from './boxes'
import { draggedOver } from './dragged'
import { placeAt, textPlaceAt, type Spot } from './placeAt'

// The line where something dragged over the page would go; none when it would go nowhere.
// StarterKit's (ProseMirror's dropcursor) works out its own place, from the text, and can't be given one.

interface Line {
	left: number
	top: number
	width: number
	height: number
}

const upright = (x: number, { top, height }: DOMRect): Line => ({ left: x, top, width: 0, height })
const flat = (y: number, { left, width }: DOMRect): Line => ({ left, top: y, width, height: 0 })

/** Upright between blocks side by side and flat between stacked ones, halfway to the block on that
 *  side, or on the edge when there's none there. In an empty block, flat through its middle. */
const lineAtSpot = (view: EditorView, { block, side }: Spot): Line | null => {
	if (side === 'inside') {
		const box = contentBoxOf(view, block)
		return box && flat((box.top + box.bottom) / 2, box)
	}
	const box = boxOf(view, block)
	if (!box) return null
	const siblings = siblingBoxes(view, block)
	const index = siblings.findIndex(({ pos }) => pos === block)
	const next = siblings[side === 'before' ? index - 1 : index + 1]?.box
	const flow = flowOf(siblings)
	if (flow === 'down')
		return side === 'before'
			? flat(next && next.bottom <= box.top ? (next.bottom + box.top) / 2 : box.top, box)
			: flat(next && next.top >= box.bottom ? (next.top + box.bottom) / 2 : box.bottom, box)
	const beside = next && areSideBySide(box, next) ? next : null
	return (side === 'before') === (flow === 'right')
		? upright(beside ? (beside.right + box.left) / 2 : box.left, box)
		: upright(beside ? (beside.left + box.right) / 2 : box.right, box)
}

const lineInText = (view: EditorView, at: number): Line | null => {
	const $at = view.state.doc.resolve(at)
	if ($at.parent.inlineContent) {
		const { left, top, bottom } = view.coordsAtPos(at)
		return { left, top, width: 0, height: bottom - top }
	}
	// Lines of text that go between blocks.
	if ($at.nodeAfter) return lineAtSpot(view, { block: at as NodePosition, side: 'before' })
	const { nodeBefore } = $at
	if (nodeBefore)
		return lineAtSpot(view, {
			block: (at - nodeBefore.nodeSize) as NodePosition,
			side: 'after',
		})
	return lineAtSpot(view, { block: $at.before() as NodePosition, side: 'inside' })
}

const lineFor = (view: EditorView, event: DragEvent): Line | null => {
	const dragged = draggedOver(view, event)
	if (dragged) {
		const place = placeAt(view, event, dragged)
		return place && lineAtSpot(view, place.spot)
	}
	const at = textPlaceAt(view, event, view.dragging?.slice ?? null)
	return at === null ? null : lineInText(view, at)
}

/** Draws the line, in an element of this class, in the box the page scrolls in, so it stays at its
 *  place as the page scrolls. */
export const dropLine = (className: string): Plugin =>
	new Plugin({
		view(view) {
			const element = document.createElement('div')
			element.className = className
			element.setAttribute('aria-hidden', 'true')

			const onDragOver = (event: DragEvent) => {
				const line = lineFor(view, event)
				const parent = view.dom.offsetParent
				if (!line || !parent) {
					element.remove()
					return
				}
				const origin = parent.getBoundingClientRect()
				Object.assign(element.style, {
					left: `${line.left - origin.left - parent.clientLeft + parent.scrollLeft}px`,
					top: `${line.top - origin.top - parent.clientTop + parent.scrollTop}px`,
					width: `${line.width}px`,
					height: `${line.height}px`,
				})
				if (element.parentNode !== parent) parent.appendChild(element)
			}
			const end = () => {
				element.remove()
			}
			const onDragLeave = ({ relatedTarget }: DragEvent) => {
				if (!(relatedTarget instanceof Node && view.dom.contains(relatedTarget))) end()
			}

			view.dom.addEventListener('dragover', onDragOver)
			view.dom.addEventListener('dragleave', onDragLeave)
			// On the window: the handle dragged is outside the page.
			window.addEventListener('drop', end, true)
			window.addEventListener('dragend', end, true)
			return {
				destroy() {
					element.remove()
					view.dom.removeEventListener('dragover', onDragOver)
					view.dom.removeEventListener('dragleave', onDragLeave)
					window.removeEventListener('drop', end, true)
					window.removeEventListener('dragend', end, true)
				},
			}
		},
	})
