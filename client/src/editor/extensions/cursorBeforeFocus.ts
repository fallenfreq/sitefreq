import { Plugin } from '@tiptap/pm/state'
import { Extension } from '@tiptap/vue-3'

// A click into the editor from outside it: the browser's cursor goes where the click is before the
// editor takes the keys. ProseMirror (1.45.0) takes them first, on the press, and then moves the
// cursor. Safari, given an editor whose cursor it no longer has, goes back to one of its own: it
// scrolls to where the cursor was, or puts it at the page's start. ProseMirror undoes that, but not
// on a page that starts with a picture or a divider, so what was typed went there. Remove once the
// checks "a click back into the editor" (client/e2e/editor.spec.ts) pass without it.
export const CursorBeforeFocus = Extension.create({
	name: 'cursorBeforeFocus',

	addProseMirrorPlugins: () => [
		new Plugin({
			props: {
				handleDOMEvents: {
					mousedown(view, { button, clientX, clientY }) {
						if (button !== 0 || !view.editable || view.hasFocus()) return false
						// Not in every Firefox, which has no need of it.
						const at = document.caretRangeFromPoint?.(clientX, clientY)
						if (at && view.dom.contains(at.startContainer))
							getSelection()?.collapse(at.startContainer, at.startOffset)
						return false
					},
				},
			},
		}),
	],
})
