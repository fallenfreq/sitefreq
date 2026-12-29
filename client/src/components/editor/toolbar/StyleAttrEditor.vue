<template>
	<div class="style-attr-editor-root sl-stack sf-gap-2xs">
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
				<CodeField
					ref="code"
					v-model="text"
					language="css"
					:control="control"
					:problems-in="styleProblems"
				/>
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
		<p v-if="problem" :id="problemId" class="sf-text-xs sf-variant-danger">{{ problem }}</p>
	</div>
</template>

<script setup lang="ts">
import CodeField from '#/components/editor/CodeField.vue'
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfButton from '#/components/ui/SfButton.vue'
import { styleProblems } from '#/utils/editor/styleProblems'
import { computed, nextTick, onUnmounted, ref, useId, useTemplateRef, watch } from 'vue'

const props = defineProps<{ value: string }>()
const emit = defineEmits<{ typed: [value: string] }>()

const code = useTemplateRef('code')
const wrap = ref<HTMLDialogElement | null>(null)
const fullscreen = ref(false)

// The row writes what's typed to the block; what the block has comes back here.
const text = ref(props.value)
watch(text, (typed) => emit('typed', typed))
watch(
	() => props.value,
	(value) => {
		text.value = value
	},
)
// The first thing wrong with what the block has, in words under the box as well as marked in it.
const problem = computed(() => styleProblems(props.value)[0]?.message)
const problemId = useId()
const control = computed(() => ({
	'aria-label': 'Style',
	class: 'style-field sf-size-2xs sf-text-xs',
	...(problem.value && { 'aria-describedby': problemId }),
}))

const closeFullscreen = () => {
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
	if (isFs) code.value?.focus()
})

onUnmounted(() => document.removeEventListener('keydown', onKeyDown))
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

	/* The field takes the row, as tall as its code up to a limit, then scrolls, as a text area. */
	.style-editor-frame > :first-child {
		flex: 1;
		min-width: 0;
	}
	:deep(.style-field) {
		min-block-size: 44px;
		max-block-size: 150px;
		overflow-y: auto;
	}
	.style-editor-frame--fs :deep(.style-field) {
		block-size: 60vh;
		max-block-size: none;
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
