import { Plugin, PluginKey } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { Extension } from '@tiptap/vue-3'

interface Place {
	left: number
	top: number
}

// ProseMirror (from 1.43) scrolls to the cursor as the mouse is pressed, and on each move after it.
// On a line partly under the top bar, or partly below the window, the page moved under the mouse, so
// the next move, however small, selected up to another line, and typing replaced it. While the mouse
// is still on the line pressed, the page stays: the line is where the mouse is. Dragged to another
// line, the page scrolls as before. Remove once the checks "a line half off the screen"
// (client/e2e/editor.spec.ts) pass without it (T-271, with what it doesn't cover).
export const PressKeepsPage = Extension.create({
	name: 'pressKeepsPage',

	addProseMirrorPlugins() {
		let pressed: Place | null = null
		let mouse: Place | null = null
		const track = ({ clientX: left, clientY: top }: MouseEvent) => (mouse = { left, top })
		const byMouse = new PluginKey<boolean>('pressKeepsPage')
		return [
			new Plugin<boolean>({
				key: byMouse,
				state: {
					init: () => false,
					apply: (tr, was) =>
						tr.getMeta('appendedTransaction') ? was : !!tr.getMeta('pointer'),
				},
				props: {
					handleDOMEvents: {
						mousedown: (_view, event) => {
							pressed = track(event)
						},
					},
					handleScrollToSelection: (view) =>
						!!byMouse.getState(view.state)
						&& !!pressed
						&& !!mouse
						&& onOneLine(view, pressed, mouse),
				},
				view: () => {
					// Before ProseMirror's own, on the document.
					window.addEventListener('mousemove', track, true)
					return { destroy: () => window.removeEventListener('mousemove', track, true) }
				},
			}),
		]
	},
})

const lineAt = (view: EditorView, at: Place) => {
	const found = view.posAtCoords(at)
	return found && view.coordsAtPos(found.pos, found.affinity || 1)
}

const onOneLine = (view: EditorView, a: Place, b: Place) => {
	const [one, other] = [lineAt(view, a), lineAt(view, b)]
	return !!one && !!other && one.top < other.bottom && other.top < one.bottom
}
