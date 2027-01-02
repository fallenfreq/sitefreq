<template>
	<!-- The editor is made as this mounts, so there's nothing to show for that moment. -->
	<div v-if="editor">
		<EditorTopBar :editor="editor" />
		<!-- The code view shows instead of the page, which stays underneath with its undo. -->
		<div
			v-if="!editorStore.isCodeView"
			class="editor-tools"
			:class="{ 'editor-tools--aside': isDragOver }"
		>
			<FloatingToolbar :editor="editor" />
			<ToolbarScrollHint :editor="editor" />
			<FloatingDragHandle :editor="editor" />
			<TableControls :editor="editor" :top-inset="editorTopBarHeight" />
		</div>
		<!-- The document sits in the page shell, as a stored page does; the bars are the editor's.
		     page-content: in an inset, its blocks become the inset's items (slLayout.ts). -->
		<SfPageShell>
			<EditorContent v-show="!editorStore.isCodeView" class="page-content" :editor="editor" />
			<CodeView v-if="editorStore.isCodeView" />
		</SfPageShell>
	</div>
</template>

<script setup lang="ts">
import SfPageShell from '#/components/ui/SfPageShell.vue'
import { settingsCheck } from '#/componentSettings/settingWarnings'
import { useDragOver } from '#/composables/editor/useDragOver'
import { useNodeViewInteractions } from '#/composables/editor/useNodeViewInteractions'
import { getContentExtensions } from '#/config/editor/contentExtensions'
import { usePageComponents } from '#/config/editor/pageComponents'
import { BlockDrop } from '#/editor/blockDrop/blockDrop'
import Commands from '#/editor/extensions/commands/commands'
import suggestion from '#/editor/extensions/commands/suggestion'
import { CursorBeforeFocus } from '#/editor/extensions/cursorBeforeFocus'
import { DragHandle } from '#/editor/extensions/dragHandle'
import { EmptyBlocks } from '#/editor/extensions/emptyBlocks'
import { defaultToolbarItems } from '#/editor/extensions/floatingToolbar/defaultItems'
import {
	FloatingToolbarExtension,
	type ToolbarItem,
} from '#/editor/extensions/floatingToolbar/index'
import { MultiSelectExtension, multiSelectPluginKey } from '#/editor/extensions/multiSelect'
import { PageWarnings } from '#/editor/extensions/pageWarnings'
import { PasteNotice } from '#/editor/extensions/pasteNotice'
import { PictureUploads } from '#/editor/extensions/pictureUploads'
import { PressKeepsPage } from '#/editor/extensions/pressKeepsPage'
import { RememberCursor } from '#/editor/extensions/rememberCursor'
import {
	editorTopBarHeight,
	ScrollClearOfEditorTopBar,
} from '#/editor/extensions/scrollClearOfEditorTopBar'
import { UpdateAttributesAt } from '#/editor/extensions/updateAttributesAt'
import { PAGE_DOCUMENT } from '#/editor/pageDocument'
import { dataCheck } from '#/editor/savedData/dataWarnings'
import { withSavedData } from '#/editor/savedData/savedData'
import { framePageDraws } from '#/pageFrames/framePageDraws'
import FramePagePlace from '#/pageFrames/FramePagePlace.vue'
import { logProblem } from '#/services/errors'
import { useAllSiteData } from '#/siteData/siteData'
import { useFreshSiteData } from '#/siteData/useFreshSiteData'
import { useDragHandleStore } from '#/stores/dragHandleStore'
import { useEditorStore } from '#/stores/editorStore'
import { useMultiSelectStore } from '#/stores/multiSelectStore'
import TableControls from '#/tableControls/TableControls.vue'
import Placeholder from '@tiptap/extension-placeholder'
import { EditorContent, useEditor, type Content, type Editor } from '@tiptap/vue-3'
import { onBeforeUnmount, provide, watch } from 'vue'
import CodeView from './CodeView.vue'
import EditorTopBar from './EditorTopBar.vue'
import FloatingDragHandle from './FloatingDragHandle.vue'
import FloatingToolbar from './FloatingToolbar.vue'
import ToolbarScrollHint from './ToolbarScrollHint.vue'

// What the editor opens: a stored page, our own HTML (the demo, the layout test cases), or nothing
// (a new page). Read once: each page opens in a new editor.
const props = defineProps<{ content: Content }>()
// Once it has taken its content the editor has opened, for the view to open its page with; it
// closes as it leaves the screen. Content it can't read it refuses, for the view to say so.
const emit = defineEmits<{ opened: [editor: Editor]; closed: [editor: Editor]; refused: [] }>()

// A page frame's place for a page, while it's written.
provide(framePageDraws, FramePagePlace)

const toolbarItems: ToolbarItem[] = defaultToolbarItems
const dragHandleStore = useDragHandleStore()
const multiSelectStore = useMultiSelectStore()
// The toolbar, the handle and the table's controls step aside while something is dragged: they'd cover
// the blocks under them, which then couldn't be dropped on.
const isDragOver = useDragOver()

// The site's saved data, which the page shows values of.
const siteData = useAllSiteData()
useFreshSiteData()
const values = () => siteData
const components = usePageComponents()

const editor = useEditor({
	extensions: [
		MultiSelectExtension,
		UpdateAttributesAt,
		FloatingToolbarExtension.configure({ items: toolbarItems }),
		DragHandle.configure({
			shouldShowHandle: (node, depth) =>
				depth <= dragHandleStore.activeDepth
				&& !!(node.isBlock || node.isAtom || node.type.spec.draggable),
		}),
		BlockDrop.configure({
			// Before the drop changes the page, so the handle and the toolbar, which follow every change,
			// go to what was dropped and not to where it was dragged from.
			onDrop: (depth) => {
				dragHandleStore.setActiveDepth(depth)
				dragHandleStore.setIsDragging(false)
				dragHandleStore.setFrozenTargetPos(null)
			},
		}),
		...withSavedData(
			getContentExtensions({ components, values, tableNodeSelection: true }),
			values,
		),
		Placeholder.configure({
			includeChildren: true,
			showOnlyCurrent: false,
			placeholder: ({ node }) => {
				if (node.type.name === 'heading') return "What's the title?"
				return 'Type slash for commands'
			},
		}),
		// TipTap has a core extension called commands, and two extensions can't share a name.
		Commands.extend({ name: 'slashCommands' }).configure({ suggestion }),
		// The cursor is kept for a stored page (a new one once Save names it), and puts it in.
		RememberCursor.configure({ key: () => useEditorStore().page?.slug ?? null }),
		ScrollClearOfEditorTopBar,
		CursorBeforeFocus,
		PressKeepsPage,
		PageWarnings.configure({
			others: [dataCheck(siteData), settingsCheck(components, siteData)],
		}),
		PasteNotice,
		PictureUploads,
		EmptyBlocks,
	],
	content: '',
	// TipTap's stylesheet: what's for editing is the app's (tiptap-editing.css), how the text
	// runs is served (documentText.ts), as on a published page.
	injectCSS: false,
	editorProps: {
		attributes: {
			// The page's box for its blocks, as on a published page (slLayout.ts). It keeps
			// ProseMirror's translate="no": a translation of the page being edited would be saved.
			class: PAGE_DOCUMENT,
			// ARIA counts a text field as one line unless it says so. Chrome and Safari see that this
			// one takes many; Firefox doesn't.
			'aria-label': 'Page content',
			'aria-multiline': 'true',
		},
	},
	parseOptions: {},
})

useNodeViewInteractions()
const editorStore = useEditorStore()
// Opening isn't an edit: the content goes in outside the undo history, so Undo can't empty the
// page. Invalid content isn't opened: TipTap would drop what it can't read. Not useEditor's
// `content`: what plugins add on the first change would become the first undo.
watch(editor, (newEditor) => {
	if (!newEditor) return
	try {
		newEditor
			.chain()
			.setMeta('addToHistory', false)
			.setContent(props.content, { errorOnInvalidContent: true, emitUpdate: false })
			.run()
	} catch (error) {
		logProblem(error, "This page can't be opened")
		emit('refused')
		return
	}
	emit('opened', newEditor)
	newEditor.on('transaction', () => {
		const state = multiSelectPluginKey.getState(newEditor.state)
		multiSelectStore.sync(state?.positions ?? [])
	})
})
// Leaving the page closes it, so the next editor starts with no page: Save can't write over this
// one.
onBeforeUnmount(() => {
	if (editor.value) emit('closed', editor.value)
})
</script>

<style>
/* Editor-UI only — styles that apply to the editing experience, not rendered content.
   Content looks come from the theme (elements wearing sf); how the document's blocks sit
   (how its text runs, spacing, node views, a video's default box) is fixed CSS served with the
   theme (api/src/domain/css/documentText.ts, blockSpacing.ts, nodeViews.ts, embeds.ts). */

/* But not while one is used: a file goes on the open Picture panel, words within a field. A file's drag
   starts in another window, which takes the focus, so an open panel is asked for too. */
.editor-tools--aside:not(:focus-within, :has(:popover-open)) {
	visibility: hidden;
}

.tiptap div[data-container],
.tiptap img[draggable='true'] {
	cursor: grab;
	&:active {
		cursor: grabbing;
	}
}

.tiptap div[data-container] > * {
	cursor: default;
}

/* TipTap placeholder — mirrors sf-field::placeholder's muted tint. Kept as a scoped
   bridge because TipTap's Placeholder extension writes the .is-empty class internally
   and we don't add .sf-field to editor node children. */
.tiptap p.is-empty::before {
	color: rgba(var(--sf-fg_primary) / var(--sf-alpha-5));
	content: attr(data-placeholder);
	float: left;
	height: 0;
	pointer-events: none;
}

.tiptap.page-document:focus {
	outline: none;
}
</style>
