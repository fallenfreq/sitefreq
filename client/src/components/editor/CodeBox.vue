<template>
	<EditorContent v-if="editor" :editor="editor" />
</template>

<script setup lang="ts">
import { CodeBlockExtension } from '#/config/editor/codeBlockExtension'
import type { languages } from '#/config/editor/lowlight'
import { CursorBeforeFocus } from '#/editor/extensions/cursorBeforeFocus'
import { OwnLook } from '#/editor/extensions/ownLook'
import { PressKeepsPage } from '#/editor/extensions/pressKeepsPage'
import type { Editor } from '@tiptap/core'
import { Document } from '@tiptap/extension-document'
import { Text } from '@tiptap/extension-text'
import { UndoRedo } from '@tiptap/extensions'
import { EditorContent, useEditor, type Extensions } from '@tiptap/vue-3'
import { watch } from 'vue'

// Code to edit, coloured, with an undo of its own: the page editor's code view and the Data page's
// JSON. Tab goes on to the next control.
const code = defineModel<string>({ required: true })
const {
	language,
	label,
	describedBy,
	boxClass,
	extensions = [],
} = defineProps<{
	language: keyof typeof languages
	/** What a screen reader calls it. */
	label: string
	/** The id of the words that describe it. */
	describedBy?: string
	/** The class of the box typed in. */
	boxClass?: string
	/** What the place it's in needs besides. */
	extensions?: Extensions
}>()
const emit = defineEmits<{ created: [editor: Pick<Editor, 'commands' | 'state' | 'view'>] }>()

const blockOf = (text: string) => ({
	type: 'doc',
	content: [{ type: 'codeBlock', content: text ? [{ type: 'text', text }] : [] }],
})

const opensWith = () => blockOf(code.value)
const editor = useEditor({
	extensions: [
		Document.extend({ content: 'codeBlock' }),
		Text,
		// Without the code block's keys: they leave the block or turn it into a paragraph, which a
		// document of only code can't hold.
		CodeBlockExtension.extend({ addKeyboardShortcuts: () => ({}) }).configure({
			defaultLanguage: language,
		}),
		UndoRedo,
		OwnLook,
		CursorBeforeFocus,
		PressKeepsPage,
		...extensions,
	],
	content: opensWith(),
	// TipTap's stylesheet is the app's and the served one's (TiptapEditor.vue).
	injectCSS: false,
	editorProps: {
		attributes: {
			...(boxClass ? { class: boxClass } : {}),
			...(describedBy ? { 'aria-describedby': describedBy } : {}),
			'aria-label': label,
			'aria-multiline': 'true',
		},
	},
	onCreate: ({ editor }) => emit('created', editor),
	onUpdate: ({ editor }) => {
		code.value = editor.getText()
	},
})
// Changed from outside, as when a save tidies it.
watch(code, (text) => {
	if (editor.value && text !== editor.value.getText())
		editor.value.commands.setContent(blockOf(text), { emitUpdate: false })
})
</script>
