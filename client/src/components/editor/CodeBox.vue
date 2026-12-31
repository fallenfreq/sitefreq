<template>
	<EditorContent
		v-if="editor"
		class="code-box"
		:class="{ 'code-box--wraps': codeBox.wraps }"
		:editor="editor"
	/>
</template>

<script setup lang="ts">
import type { ControlAttributes } from '#/components/input/controlAttributes'
import type { ButtonSize } from '#/components/ui/SfButton.vue'
import { CodeBlockExtension } from '#/config/editor/codeBlockExtension'
import type { languages } from '#/config/editor/lowlight'
import { codeProblems, type CodeProblem } from '#/editor/extensions/codeProblems'
import { CursorBeforeFocus } from '#/editor/extensions/cursorBeforeFocus'
import { LineNumbers } from '#/editor/extensions/lineNumbers'
import { OwnLook } from '#/editor/extensions/ownLook'
import { PressKeepsPage } from '#/editor/extensions/pressKeepsPage'
import { useCodeBoxStore } from '#/stores/codeBoxStore'
import type { Editor } from '@tiptap/core'
import { Document } from '@tiptap/extension-document'
import { Text } from '@tiptap/extension-text'
import { UndoRedo } from '@tiptap/extensions'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { EditorContent, useEditor, type Extensions } from '@tiptap/vue-3'
import { computed, shallowRef, watch } from 'vue'

// Code to edit, coloured, its lines numbered, with an undo of its own: the page's code block, in an
// editor with nothing else. The page editor's code view, and a field (CodeField.vue). Tab goes on to
// the next control, in Chrome by way of code that scrolls, which it makes a stop for the arrow keys
// (typing there still goes in the code).
const code = defineModel<string>({ required: true })
const {
	language,
	attributes,
	size,
	reachesEdges = false,
	problemsIn,
	extensions = [],
} = defineProps<{
	language: keyof typeof languages
	/** The attributes of the part typed in, with what a screen reader calls it. */
	attributes: ControlAttributes
	/** The space round the code. No size means the theme's for a code block. */
	size?: ButtonSize | undefined
	/** Reaches across the page's side margins to the screen's edges. */
	reachesEdges?: boolean
	/** What's wrong in the code, marked where it is once typing stops. Taken as the box is made. */
	problemsIn?: ((code: string) => readonly CodeProblem[]) | undefined
	/** What the place it's in needs besides. */
	extensions?: Extensions
}>()
const codeBox = useCodeBoxStore()
const emit = defineEmits<{ created: [editor: Pick<Editor, 'commands' | 'state' | 'view'>] }>()

const boxClasses = computed(() =>
	[size && `sf-size-${size}`, reachesEdges && 'sl-bleed sf-is-edge-left sf-is-edge-right']
		.filter(Boolean)
		.join(' '),
)

const blockOf = (text: string) => ({
	type: 'doc',
	content: [{ type: 'codeBlock', content: text ? [{ type: 'text', text }] : [] }],
})

/** The part typed in. */
const typed = shallowRef<HTMLElement | null>(null)
const opensWith = () => blockOf(code.value)
const editor = useEditor({
	extensions: [
		Document.extend({ content: 'codeBlock' }),
		Text,
		// Without the code block's keys: they leave the block or turn it into a paragraph, which a
		// document of only code can't hold.
		CodeBlockExtension.extend({
			addKeyboardShortcuts: () => ({}),
		}).configure({
			defaultLanguage: language,
		}),
		UndoRedo,
		OwnLook,
		CursorBeforeFocus,
		PressKeepsPage,
		LineNumbers,
		...(problemsIn ? [codeProblems(problemsIn)] : []),
		...extensions,
	],
	content: opensWith(),
	// TipTap's stylesheet is the app's and the served one's (TiptapEditor.vue).
	injectCSS: false,
	editorProps: {
		attributes: () => ({ ...attributes, 'aria-multiline': 'true' }),
		decorations: ({ doc }) =>
			DecorationSet.create(doc, [
				Decoration.node(0, doc.content.size, { class: boxClasses.value }),
			]),
		// Escape does nothing in code, so it's left to what the box is in, such as a panel it closes:
		// ProseMirror would take it, and does nothing with a key said to be handled here.
		handleDOMEvents: { keydown: (_, { key }) => key === 'Escape' },
	},
	onCreate: ({ editor }) => {
		typed.value = editor.view.dom
		emit('created', editor)
	},
	onUpdate: ({ editor }) => {
		code.value = editor.getText()
	},
})
// ProseMirror reads these as it draws, so a change of ours has it draw again.
watch(
	() => [attributes, boxClasses.value],
	() => editor.value?.setOptions({}),
)
// Changed from outside, as when a save tidies it.
watch(code, (text) => {
	if (editor.value && text !== editor.value.getText())
		editor.value.commands.setContent(blockOf(text), { emitUpdate: false })
})
defineExpose({ typed, focus: () => editor.value?.commands.focus() })
</script>

<style>
@layer ui {
	/* A number is out of its line, in a column beside the code, which stays as long lines scroll under
	   it, and which they wrap clear of. */
	.code-box pre {
		--code-numbers: calc(var(--code-line-digits) * 1ch + 1.5ch);
	}
	.code-box pre > code {
		padding-inline-start: var(--code-numbers);
	}
	.code-line-number::before {
		/* After the slash, what a screen reader has: nothing. */
		content: attr(data-line) / '';
		position: sticky;
		/* At its scroll area's edge: the code's, whose padding the column is in. */
		inset-inline-start: calc(-1 * var(--code-numbers) - 0.5ch);
		float: inline-start;
		inline-size: calc(var(--code-numbers) + 0.5ch);
		margin-inline-start: calc(-1 * var(--code-numbers) - 0.5ch);
		padding-inline: 0.5ch 1.5ch;
		/* The scheme's: its background, and its quieter text, whatever the character it's drawn
		   from has. */
		background: var(--code-base00);
		color: var(--code-base04);
		font-style: normal;
		font-weight: normal;
		text-align: end;
		text-indent: 0;
		pointer-events: none;
	}
	.code-box--wraps pre > code {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.code-problem {
		text-decoration: underline wavy rgb(var(--sf-danger_ink));
		text-underline-offset: 0.2em;
	}
}
</style>
