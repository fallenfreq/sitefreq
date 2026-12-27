<template>
	<EditorContent v-if="editor" class="page-content" :editor="editor" />
</template>

<script setup lang="ts">
import { CodeBlockExtension } from '#/config/editor/codeBlockExtension'
import { CursorBeforeFocus } from '#/editor/extensions/cursorBeforeFocus'
import { OwnLook } from '#/editor/extensions/ownLook'
import { PressKeepsPage } from '#/editor/extensions/pressKeepsPage'
import { ScrollClearOfEditorTopBar } from '#/editor/extensions/scrollClearOfEditorTopBar'
import { PAGE_DOCUMENT } from '#/editor/pageDocument'
import { useEditorStore } from '#/stores/editorStore'
import { Document } from '@tiptap/extension-document'
import { Text } from '@tiptap/extension-text'
import { UndoRedo } from '@tiptap/extensions'
import { EditorContent, useEditor } from '@tiptap/vue-3'

// The page as code, in an editor of its own, so Undo here undoes only the code and the page
// keeps its own. It opens with the store's `code` and the cursor where the page's was
// (`codeViewOpened`), taking the keys, and keeps `code` up to date.
const editorStore = useEditorStore()

const editor = useEditor({
	extensions: [
		Document.extend({ content: 'codeBlock' }),
		Text,
		// Without the code block's keys: they leave the block or turn it into a paragraph,
		// which a document of only code can't hold.
		CodeBlockExtension.extend({ addKeyboardShortcuts: () => ({}) }).configure({
			defaultLanguage: 'html',
		}),
		UndoRedo,
		OwnLook,
		ScrollClearOfEditorTopBar,
		CursorBeforeFocus,
		PressKeepsPage,
	],
	content: {
		type: 'doc',
		content: [
			{
				type: 'codeBlock',
				content: editorStore.code ? [{ type: 'text', text: editorStore.code }] : [],
			},
		],
	},
	// TipTap's stylesheet is the app's and the served one's (TiptapEditor.vue).
	injectCSS: false,
	editorProps: {
		attributes: {
			// The page as code, in the page's place: its box sits as the page's does (slLayout.ts).
			class: PAGE_DOCUMENT,
			'aria-label': 'Code view',
			'aria-multiline': 'true',
		},
	},
	onCreate: ({ editor }) => editorStore.codeViewOpened(editor),
	onUpdate: ({ editor }) => {
		editorStore.code = editor.getText()
	},
})
</script>
