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
// JSON. Tab goes on to the next control; in Chrome, in the code view, by way of code that scrolls,
// which it makes a stop for the arrow keys (typing there still goes in the code).
const code = defineModel<string>({ required: true })
const {
	language,
	label,
	describedBy,
	boxClass,
	hasError = false,
	extensions = [],
} = defineProps<{
	language: keyof typeof languages
	/** What a screen reader calls it. */
	label: string
	/** The id of the words that describe it. */
	describedBy?: string
	/** The class of the box typed in. */
	boxClass?: string
	/** What's in it is refused, as the words by it say. */
	hasError?: boolean
	/** What the place it's in needs besides. */
	extensions?: Extensions
}>()
const emit = defineEmits<{ created: [editor: Pick<Editor, 'commands' | 'state' | 'view'>] }>()

const FADE_ROOM = 64 // px; Root's fade is 60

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
		attributes: () => ({
			...(boxClass ? { class: boxClass } : {}),
			...(describedBy ? { 'aria-describedby': describedBy } : {}),
			...(hasError ? { 'aria-invalid': 'true' } : {}),
			'aria-label': label,
			'aria-multiline': 'true',
		}),
		// The cursor stays clear of the sides of what scrolls the code, which a theme may fade.
		scrollThreshold: { top: 0, right: FADE_ROOM, bottom: 0, left: FADE_ROOM },
		scrollMargin: { top: 5, right: FADE_ROOM, bottom: 5, left: FADE_ROOM },
	},
	onCreate: ({ editor }) => emit('created', editor),
	onUpdate: ({ editor }) => {
		code.value = editor.getText()
	},
})
// ProseMirror reads its attributes as it draws, so a change of ours has it draw again.
watch(
	() => hasError,
	() => editor.value?.setOptions({}),
)
// Changed from outside, as when a save tidies it.
watch(code, (text) => {
	if (editor.value && text !== editor.value.getText())
		editor.value.commands.setContent(blockOf(text), { emitUpdate: false })
})
</script>
