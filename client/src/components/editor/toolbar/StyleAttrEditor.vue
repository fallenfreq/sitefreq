<template>
	<div class="style-attr-editor-root">
		<!-- A dialog left in place, shown in the panel and modal for full screen: modal, it's drawn
		     in the top layer, over the panel and out of its scroll area's fade (a mask, which
		     would cut a fixed box to the panel). Not teleported: a tap on a teleported overlay
		     would count as outside the panel and close it. In the panel a screen reader still
		     hears it as a dialog ("Style"). -->
		<dialog
			ref="wrap"
			open
			aria-label="Style"
			class="style-editor-wrap"
			:class="{ 'style-editor-wrap--overlay sf-scrim': fullscreen }"
			@mousedown.stop
			@mousedown.self="closeFullscreen"
			@close="onClose"
		>
			<div
				class="style-editor-frame"
				:class="{ 'style-editor-frame--fs': fullscreen, 'sf-depth-2': fullscreen }"
			>
				<div ref="editorEl" class="style-attr-editor sf-content-frame sf-on-focus-within" />
				<!-- Out of the Tab order so Tab goes from field to field. -->
				<SfButton
					v-if="!fullscreen"
					class="style-fs-open sf-icon sf-is-contained"
					size="2xs"
					:loudness="1"
					aria-label="Full screen"
					tabindex="-1"
					@mousedown.prevent
					@click="fullscreen = true"
				>
					<MaterialIcon class="sf-text-xs">open_in_full</MaterialIcon>
				</SfButton>
				<SfButton
					v-if="fullscreen"
					class="style-fs-close sf-icon sf-is-contained"
					size="2xs"
					:loudness="1"
					aria-label="Exit full screen"
					@mousedown.prevent
					@click="closeFullscreen"
				>
					<MaterialIcon class="sf-text-lg">close_fullscreen</MaterialIcon>
				</SfButton>
			</div>
		</dialog>
	</div>
</template>

<script setup lang="ts">
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfButton from '#/components/ui/SfButton.vue'
import { useDarkModeStore } from '#/stores/darkModeStore'
import { css } from '@codemirror/lang-css'
import { bracketMatching, defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { Compartment, EditorState } from '@codemirror/state'
import { oneDark } from '@codemirror/theme-one-dark'
import { drawSelection, EditorView, highlightSpecialChars, keymap } from '@codemirror/view'
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<{ value: string }>()
const emit = defineEmits<{ update: [value: string] }>()

const editorEl = ref<HTMLElement | null>(null)
const wrap = ref<HTMLDialogElement | null>(null)
const darkModeStore = useDarkModeStore()
const themeCompartment = new Compartment()
const fullscreen = ref(false)
let view: EditorView | null = null
let debounceTimer: ReturnType<typeof setTimeout> | null = null

const flushDebounce = () => {
	if (debounceTimer === null) return
	clearTimeout(debounceTimer)
	debounceTimer = null
	const content = view?.state.doc.toString() ?? ''
	if (content !== props.value) emit('update', content)
}

onMounted(() => {
	view = new EditorView({
		state: EditorState.create({
			doc: props.value ?? '',
			extensions: [
				highlightSpecialChars(),
				drawSelection(),
				syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
				css(),
				bracketMatching(),
				keymap.of([
					{
						key: 'Enter',
						run: (v) => {
							v.dispatch(v.state.replaceSelection('\n'))
							return true
						},
					},
				]),
				themeCompartment.of(darkModeStore.isDarkMode ? oneDark : []),
				EditorView.lineWrapping,
				EditorView.contentAttributes.of({ 'aria-label': 'Style' }),
				EditorView.updateListener.of((update) => {
					if (!update.docChanged) return
					if (debounceTimer !== null) clearTimeout(debounceTimer)
					debounceTimer = setTimeout(() => {
						debounceTimer = null
						emit('update', view!.state.doc.toString())
					}, 600)
				}),
			],
		}),
		parent: editorEl.value!,
	})
})

const closeFullscreen = () => {
	flushDebounce()
	fullscreen.value = false
}

// Esc leaves full screen only; cancelling the key stops it also closing the panel.
const onKeyDown = (e: KeyboardEvent) => {
	if (e.key !== 'Escape') return
	e.preventDefault()
	closeFullscreen()
}

// Closed some other way (a phone's back gesture), full screen ends too. The close event comes
// late, so one from switching modes (closed, then opened again) finds the dialog open.
const onClose = () => {
	if (fullscreen.value && !wrap.value?.open) closeFullscreen()
}

watch(fullscreen, async (isFs) => {
	if (isFs) document.addEventListener('keydown', onKeyDown)
	else document.removeEventListener('keydown', onKeyDown)
	const dialog = wrap.value
	if (dialog) {
		if (dialog.open) dialog.close()
		if (isFs) dialog.showModal()
		else dialog.show()
	}
	await nextTick()
	view?.requestMeasure()
	if (isFs) view?.focus()
})

watch(
	() => darkModeStore.isDarkMode,
	(isDark) => {
		view?.dispatch({ effects: themeCompartment.reconfigure(isDark ? oneDark : []) })
	},
)

watch(
	() => props.value,
	(newVal) => {
		if (!view || view.state.doc.toString() === newVal) return
		view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: newVal ?? '' } })
	},
)

onUnmounted(() => {
	document.removeEventListener('keydown', onKeyDown)
	flushDebounce()
	view?.destroy()
	view = null
})
</script>

<style scoped>
@layer ui {
	.style-attr-editor-root {
		flex: 1;
		min-width: 0;
	}

	/* In the panel, the dialog is a plain box in the row: the browser's dialog look goes. */
	.style-editor-wrap {
		position: static;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		inline-size: auto;
		block-size: auto;
		max-inline-size: none;
		max-block-size: none;
		overflow: visible;
		flex: 1;
		min-width: 0;
	}
	.style-editor-wrap[open] {
		display: flex;
	}
	.style-editor-wrap::backdrop {
		background: none;
	}

	/* Positioning + centering only — chrome (background, blur) comes from sf-scrim. */
	.style-editor-wrap--overlay {
		position: fixed;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		align-items: center;
		justify-content: center;
	}

	.style-editor-frame {
		flex: 1;
		min-width: 0;
		display: flex;
		position: relative;
	}

	.style-editor-frame--fs {
		position: relative;
		width: min(80vw, 800px);
		padding: var(--sf-spacing-xs);
		display: flex;
		flex-direction: column;
	}

	/* Layout + CM overflow clipping + focus-color transition — chrome (border,
	   radius) comes from sf-content-frame, its edge while typing in it from sf-on-focus-within. */
	.style-attr-editor {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		transition: border-color 0.1s;
	}

	/* CodeMirror internal DOM — component-owned bridge to CM's expected layout.
	   The precise font-size / padding values are calibrated to CM's own metrics;
	   changing them to spacing tokens would risk breaking CM's line-measurement. */
	:deep(.cm-editor) {
		min-height: 44px;
		max-height: 150px;
		overflow-y: auto;
		background: rgb(var(--sf-surface_page));
	}

	.style-editor-frame--fs :deep(.cm-editor) {
		min-height: 0;
		max-height: 60vh;
		height: 60vh;
	}

	:deep(.cm-content) {
		font-size: var(--sf-text-xs);
		font-family: monospace;
		padding: 3px 5px;
	}

	:deep(.cm-focused) {
		outline: none;
	}

	/* The full-screen buttons sit in a corner: open in the code editor's bottom corner,
	   close in the full-screen frame's top corner. */
	.style-fs-open {
		position: absolute;
		bottom: var(--sf-spacing-2xs);
		right: var(--sf-spacing-2xs);
	}

	.style-fs-close {
		position: absolute;
		top: var(--sf-spacing-xs);
		right: var(--sf-spacing-xs);
	}
}
</style>
