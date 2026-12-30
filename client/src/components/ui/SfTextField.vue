<template>
	<!-- The field's box, and in it the part that scrolls, which the theme fades at a side with more:
	     on the box, the fade would take its edge and fill too. -->
	<div class="text-field sf-field" :class="[$attrs['class'], { 'sf-is-disabled': isDisabled }]">
		<input
			ref="input"
			v-model="text"
			class="sl-scroll-x"
			:class="{ 'sf-is-overflow-left': left, 'sf-is-overflow-right': right }"
			v-bind="attributes"
		/>
	</div>
</template>

<script lang="ts">
/**
 * A field for one line of text, which fades at a side with more to scroll to. Its class goes to its box
 * (a size); every other attribute goes to the `<input>` (`type`, `placeholder`, `id`).
 */
export default {}
</script>

<script setup lang="ts">
import { useScrollOverflow } from '#/composables/useScrollOverflow'
import { computed, useAttrs, useTemplateRef } from 'vue'

defineOptions({ inheritAttrs: false })
const text = defineModel<string>({ required: true })

const attrs = useAttrs()
const attributes = computed(() => {
	const { class: _class, ...rest } = attrs
	return rest
})
const isDisabled = computed(() => ![undefined, false].some((off) => attrs['disabled'] === off))

const input = useTemplateRef('input')
const { left, right } = useScrollOverflow(input, text)
defineExpose({ focus: () => input.value?.focus() })
</script>

<style>
@layer ui {
	/* The input covers its box, with the box's own padding, so a press or a drag anywhere in the box
	   is in the text, as in a field of the browser's. */
	.text-field {
		position: relative;
		min-inline-size: 0;
	}
	.text-field > input {
		position: absolute;
		inset: 0;
		padding: inherit;
		inline-size: 100%;
		appearance: none;
		background: none;
		border-radius: inherit;
		/* It shows focus with its cursor, and in high contrast with the ring too, as a field does. */
		--sfx-ring-alpha: 0;
	}
	/* What it's as big as: a browser's field of 20 letters. */
	.text-field::before {
		content: '';
		display: block;
		inline-size: 20ch;
		max-inline-size: 100%;
		block-size: 1lh;
	}
}
</style>
