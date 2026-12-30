import { Selection } from '@tiptap/pm/state'
import { Extension } from '@tiptap/vue-3'
import { underEditorTopBar } from './scrollClearOfEditorTopBar'

// The editor opens where its cursor was last time on this page, in this browser, the cursor's
// line just under the editor's top bar. What's above it on the page is then off the screen, so a
// picture there arriving late doesn't push it down: the browser keeps what's on screen in place
// (scroll anchoring; Safari only from 27, with a workaround in App.vue).
// A page with none kept opens at its top, the cursor at its start. In the editor the cursor is
// the place, not how far the page was scrolled (router/pagePlace.ts leaves the editor to this).
export const RememberCursor = Extension.create<{ key: () => string | null }, { ready: boolean }>({
	name: 'rememberCursor',
	addOptions: () => ({ key: () => null }),
	addStorage: () => ({ ready: false }),
	onCreate() {
		const kept = read(this.options.key())
		const { state, view } = this.editor
		// The nearest place to type: a picture or a rule kept was selected, not typed in, and the page may
		// have changed since. A block selected (a nav that starts a page frame) would go at the first key.
		// Only a page with no place to type has one selected.
		const near = state.doc.resolve(Math.min(kept ?? 0, state.doc.content.size))
		const at =
			Selection.findFrom(near, 1, true)
			?? Selection.findFrom(near, -1, true)
			?? Selection.near(near)
		scrollTo(0, 0)
		if (kept !== null) scrollTo(0, view.coordsAtPos(at.head).top - underEditorTopBar())
		// Focused at once, and before the cursor goes in. TipTap's focus command, which a cursor put
		// in first also sets off (useNodeViewInteractions.ts), comes a frame later and took the keys
		// from the name box, if they were there by then.
		view.focus()
		view.dispatch(state.tr.setSelection(at))
		// Only cursors from here on: opening the page moves it too.
		this.storage.ready = true
	},
	onSelectionUpdate() {
		const key = this.options.key()
		if (this.storage.ready && key) write(key, this.editor.state.selection.head)
	},
})

// The browser may refuse its storage (a private window, blocked site data): then nothing is kept.
const read = (key: string | null) => {
	if (!key) return null
	try {
		const kept = Number(localStorage.getItem(`cursor:${key}`))
		return Number.isInteger(kept) && kept > 0 ? kept : null
	} catch {
		return null
	}
}
const write = (key: string, at: number) => {
	try {
		localStorage.setItem(`cursor:${key}`, String(at))
	} catch {
		// Not kept: the page opens at its top next time.
	}
}
