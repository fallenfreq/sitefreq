import { Plugin } from '@tiptap/pm/state'
import { Extension } from '@tiptap/vue-3'

// How far the cursor is kept from the edges of a scroll area it's typed in, as a theme may fade what's
// there: the root theme fades 60px. ProseMirror's own is 5px.
const CLEAR = 60

/** Keeps the cursor clear of a scroll area's fades. */
export const ClearOfFades = Extension.create({
	name: 'clearOfFades',
	addProseMirrorPlugins: () => [
		new Plugin({ props: { scrollThreshold: CLEAR, scrollMargin: CLEAR } }),
	],
})
