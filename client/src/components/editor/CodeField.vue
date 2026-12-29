<template>
	<!-- The box is the field, but the part typed in is inside it, short of its padding. -->
	<div
		class="code-field sf-field sf-code-block hljs"
		:class="control.class"
		@mousedown.left.self.prevent="onPaddingPressed"
	>
		<div
			ref="scrollArea"
			class="sl-scroll-x"
			:class="{
				'sf-is-overflow-left': isOverflowLeft,
				'sf-is-overflow-right': isOverflowRight,
			}"
		>
			<CodeBox
				ref="box"
				v-model="code"
				class="code-field__code"
				:language="language"
				:attributes="attributes"
				is-bare
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import type { FormControl } from '#/components/input/formControl'
import { useScrollOverflow } from '#/composables/useScrollOverflow'
import type { languages } from '#/config/editor/lowlight'
import { computed, useTemplateRef } from 'vue'
import CodeBox from './CodeBox.vue'

// Code as a field of a form (FormField.vue). `hljs` is the code colouring's own class: its background
// and text colour, which go on the box as the code's own `<pre>` is bare.
const code = defineModel<string>({ required: true })
const { control } = defineProps<{
	language: keyof typeof languages
	/** What the form's field gives its control. */
	control: FormControl
}>()

const box = useTemplateRef('box')
const scrollArea = useTemplateRef('scrollArea')
const { left: isOverflowLeft, right: isOverflowRight } = useScrollOverflow(scrollArea)
// Pressed or dragged from, the padding places the cursor or selects as an input's does: from the
// nearest place in the code that shows.
function onPaddingPressed(pressed: MouseEvent) {
	const nearest = ({ clientX, clientY }: MouseEvent) => {
		const { left, right, top, bottom } = scrollArea.value!.getBoundingClientRect()
		return {
			left: Math.min(Math.max(clientX, left + 1), right - 1),
			top: Math.min(Math.max(clientY, top + 1), bottom - 1),
		}
	}
	const from = nearest(pressed)
	const selectTo = (mouse: MouseEvent) => box.value?.select(from, nearest(mouse))
	selectTo(pressed)
	const drag = new AbortController()
	window.addEventListener('mousemove', selectTo, { signal: drag.signal })
	window.addEventListener('mouseup', () => drag.abort(), { once: true })
}
// The box has the error's look; the part typed in has the rest, which a screen reader reads there.
const attributes = computed(() => {
	const { class: _, ...rest } = control
	return rest
})
</script>

<style>
@layer ui {
	.code-field {
		cursor: text;
	}
	/* As wide as its longest line, so the scroll area scrolls it, not the code block inside. */
	.code-field__code {
		inline-size: max-content;
		min-inline-size: 100%;
	}
	.code-field__code pre {
		contain: none;
	}
}
</style>
