import { setScrollSide } from '#/editor/scrollSide'
import { Extension } from '@tiptap/vue-3'
import { ref, watch, type WatchStopHandle } from 'vue'

/** The editor's top bar's height (EditorTopBar: the page's row and the breadcrumbs), as drawn. */
export const editorTopBarHeight = ref(0)

/** Where a line is clear of the editor's top bar: its height and a little room. */
export const underEditorTopBar = () => editorTopBarHeight.value + 8

// ProseMirror counts a line under the sticky bar as on the screen, so moving the cursor up could
// leave the line being written hidden there. It scrolls once a line comes within that of the top,
// to that from it, set again as the bar's height changes.
// It uses them in a scroll area on the page too, keeping the line that far from its top.
export const ScrollClearOfEditorTopBar = Extension.create<object, { stop: WatchStopHandle | null }>(
	{
		name: 'scrollClearOfEditorTopBar',
		addStorage: () => ({ stop: null }),
		onCreate() {
			this.storage.stop = watch(
				editorTopBarHeight,
				() => {
					const top = underEditorTopBar()
					setScrollSide(this.editor, 'top', { threshold: top, margin: top })
				},
				{ immediate: true },
			)
		},
		onDestroy() {
			this.storage.stop?.()
		},
	},
)
