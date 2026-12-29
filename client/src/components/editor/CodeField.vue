<template>
	<!-- The frame stands for the box in it: its edge, its focus and its error. -->
	<div
		class="code-field sf-content-frame sf-on-focus-within"
		:class="{ 'sf-is-error': hasError }"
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
				v-model="code"
				class="code-field__code"
				:language="language"
				:label="label"
				:described-by="describedBy"
				:has-error="hasError"
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import { useScrollOverflow } from '#/composables/useScrollOverflow'
import type { languages } from '#/config/editor/lowlight'
import { useTemplateRef } from 'vue'
import CodeBox from './CodeBox.vue'

// Code as a field of a form.
const code = defineModel<string>({ required: true })
defineProps<{
	language: keyof typeof languages
	/** What a screen reader calls it. */
	label: string
	/** The id of the words that describe it. */
	describedBy: string
	/** What's in it is refused, as the words by it say. */
	hasError: boolean
}>()

const { left: isOverflowLeft, right: isOverflowRight } = useScrollOverflow(
	useTemplateRef('scrollArea'),
)
</script>

<style>
@layer ui {
	.code-field {
		overflow: clip;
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
