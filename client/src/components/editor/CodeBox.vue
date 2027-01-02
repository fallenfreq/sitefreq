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
import { useScrollOverflow } from '#/composables/useScrollOverflow'
import { CodeBlockExtension } from '#/config/editor/codeBlockExtension'
import type { languages } from '#/config/editor/lowlight'
import { codeProblems, type CodeProblem } from '#/editor/extensions/codeProblems'
import { CursorBeforeFocus } from '#/editor/extensions/cursorBeforeFocus'
import { OwnLook } from '#/editor/extensions/ownLook'
import { PressKeepsPage } from '#/editor/extensions/pressKeepsPage'
import { numberedLines } from '#/editor/numberedLines'
import { setScrollSide } from '#/editor/scrollSide'
import { useCodeBoxStore } from '#/stores/codeBoxStore'
import type { Editor } from '@tiptap/core'
import { Document } from '@tiptap/extension-document'
import { Text } from '@tiptap/extension-text'
import { UndoRedo } from '@tiptap/extensions'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { EditorContent, useEditor, type Extensions } from '@tiptap/vue-3'
import { computed, ref, shallowRef, watch, watchEffect } from 'vue'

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

const sizeClass = computed(() => (size ? `sf-size-${size}` : undefined))
const boxClasses = computed(() =>
	[sizeClass.value, reachesEdges && 'sl-bleed sf-is-edge-left sf-is-edge-right']
		.filter(Boolean)
		.join(' '),
)

const blockOf = (text: string) => ({
	type: 'doc',
	content: [{ type: 'codeBlock', content: text ? [{ type: 'text', text }] : [] }],
})

/** The part typed in. */
const typed = shallowRef<HTMLElement | null>(null)
/** The scroll area in the code block, whose edge its numbers are pinned to. */
const scrollArea = shallowRef<HTMLElement | null>(null)
/** How far in from the scroll area's left edge its code starts, past the numbers and the gap. */
const codeStart = ref(0)
const opensWith = () => blockOf(code.value)
const editor = useEditor({
	extensions: [
		Document.extend({ content: 'codeBlock' }),
		Text,
		// Without the code block's keys: they leave the block or turn it into a paragraph, which a
		// document of only code can't hold. Its lines numbered beside it.
		CodeBlockExtension.extend({
			addKeyboardShortcuts: () => ({}),
			addNodeView: () =>
				numberedLines({
					wraps: () => codeBox.wraps,
					shows: (area) => (scrollArea.value = area),
					codeStart: (distance) => (codeStart.value = distance),
				}),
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
// The scroll area is drawn by the editor, so its classes are put on it here: the sides with more,
// where its numbers turn solid over the code, and its scrollbars if the reader has them shown.
const { top, right, bottom, left } = useScrollOverflow(scrollArea, code)
watchEffect(() => {
	const area = scrollArea.value
	if (!area) return
	area.classList.toggle('sl-scrollbars', codeBox.showsScrollbars)
	area.classList.toggle('sf-is-overflow-top', top.value)
	area.classList.toggle('sf-is-overflow-right', right.value)
	area.classList.toggle('sf-is-overflow-bottom', bottom.value)
	area.classList.toggle('sf-is-overflow-left', left.value)
})
// The cursor is kept clear of the numbers, in front of the code scrolled along, as of anything at a
// side: once it comes nearer than where the code starts, it scrolls back to there.
watch([editor, codeStart], ([editor, distance]) => {
	if (editor) setScrollSide(editor, 'left', { threshold: distance, margin: distance })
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
	/* The numbers, beside the code: in the scheme's quieter text, ending level with each other. What
	   covers the gap beside them when code passes under is the theme's. */
	.code-box__numbers {
		color: var(--code-base04);
		text-align: end;
		user-select: none;
	}
	.code-box__numbers > * {
		display: block;
	}
	/* Drawn, not text of the page's, so the browser's Find doesn't match them (Chrome, Firefox). */
	.code-box__numbers > ::before {
		content: attr(data-line);
	}
	/* A block, as the reset makes a pre's own code, which this code, in a cell, no longer is: typing
	   over all of an inline one's text, Chrome and Safari take it away and put what's typed in its
	   cell, outside what the editor reads, which then loses it. */
	.code-box pre code {
		display: block;
	}
	.code-box--wraps pre code {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.code-problem {
		text-decoration: underline wavy rgb(var(--sf-danger_ink));
		text-underline-offset: 0.2em;
	}
}
</style>
