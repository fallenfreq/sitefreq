<template>
	<EditorContent v-if="editor" :editor="editor" />
</template>

<script setup lang="ts">
import type { ControlAttributes } from '#/components/input/controlAttributes'
import { CodeBlockExtension } from '#/config/editor/codeBlockExtension'
import type { languages } from '#/config/editor/lowlight'
import { codeProblems, type CodeProblem } from '#/editor/extensions/codeProblems'
import { CursorBeforeFocus } from '#/editor/extensions/cursorBeforeFocus'
import { OwnLook } from '#/editor/extensions/ownLook'
import { PressKeepsPage } from '#/editor/extensions/pressKeepsPage'
import type { Editor } from '@tiptap/core'
import { Document } from '@tiptap/extension-document'
import { Text } from '@tiptap/extension-text'
import { UndoRedo } from '@tiptap/extensions'
import { EditorContent, useEditor, type Extensions } from '@tiptap/vue-3'
import { watch } from 'vue'

// Code to edit, coloured, with an undo of its own: the page's code block, in an editor with nothing
// else. The page editor's code view, and a field (CodeField.vue). Tab goes on to the next control, in
// Chrome by way of code that scrolls, which it makes a stop for the arrow keys (typing there still
// goes in the code).
const code = defineModel<string>({ required: true })
const {
	language,
	attributes,
	isBare = false,
	problemsIn,
	extensions = [],
} = defineProps<{
	language: keyof typeof languages
	/** The attributes of the part typed in, with what a screen reader calls it. */
	attributes: ControlAttributes
	/** The part typed in has the look of code, so the code block in it has none. */
	isBare?: boolean
	/** What's wrong in the code, marked where it is once typing stops. Taken as the box is made. */
	problemsIn?: ((code: string) => readonly CodeProblem[]) | undefined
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
		CodeBlockExtension.extend({
			addKeyboardShortcuts: () => ({}),
			...(isBare && { ownLook: () => ({ translate: 'no' }) }),
		}).configure({
			defaultLanguage: language,
		}),
		UndoRedo,
		OwnLook,
		CursorBeforeFocus,
		PressKeepsPage,
		...(problemsIn ? [codeProblems(problemsIn)] : []),
		...extensions,
	],
	content: opensWith(),
	// TipTap's stylesheet is the app's and the served one's (TiptapEditor.vue).
	injectCSS: false,
	editorProps: {
		attributes: () => ({ ...attributes, 'aria-multiline': 'true' }),
		// Escape does nothing in code, so it's left to what the box is in, such as a panel it closes:
		// ProseMirror would take it, and does nothing with a key said to be handled here.
		handleDOMEvents: { keydown: (_, { key }) => key === 'Escape' },
	},
	onCreate: ({ editor }) => emit('created', editor),
	onUpdate: ({ editor }) => {
		code.value = editor.getText()
	},
})
// ProseMirror reads its attributes as it draws, so a change of ours has it draw again.
watch(
	() => attributes,
	() => editor.value?.setOptions({}),
)
// Changed from outside, as when a save tidies it.
watch(code, (text) => {
	if (editor.value && text !== editor.value.getText())
		editor.value.commands.setContent(blockOf(text), { emitUpdate: false })
})
defineExpose({ focus: () => editor.value?.commands.focus() })
</script>

<style>
@layer ui {
	.code-problem {
		text-decoration: underline wavy rgb(var(--sf-danger_ink));
		text-underline-offset: 0.2em;
	}
}
</style>
