<template>
	<!-- A list of options shown while the focus stays in a field (the editor, a search box), which
	     names the highlighted row (aria-activedescendant, useHighlightedOption). Every row is an
	     option, drawn as a menu row: a moving pointer highlights it, so one row is ever lit, and a
	     press picks it without taking the focus. -->
	<ul :id role="listbox" :aria-label="label" class="option-list sl-stack sf-gap-2xs">
		<li
			v-for="(option, index) in options"
			:id="optionId(id, index)"
			:key="optionKey(option)"
			role="option"
			:aria-selected="index === highlighted"
			class="option-list__row sf-menu-item sf-is-contained sf-on-active sl-cluster sl-squeeze sl-align-x-start sf-gap-xs"
			:class="{ 'sf-on-current': index === highlighted }"
			@pointermove="highlighted = index"
			@mousedown.prevent
			@click="emit('pick', index)"
		>
			<slot :option :index />
		</li>
	</ul>
</template>

<script setup lang="ts" generic="T">
import { optionId } from '#/composables/useHighlightedOption'

defineProps<{
	id: string
	// What a screen reader calls the list.
	label: string
	options: readonly T[]
	optionKey: (option: T) => PropertyKey
}>()
// The list sets it only on a moving pointer: rows passing under a still mouse as the list
// changes don't.
const highlighted = defineModel<number>('highlighted', { required: true })
const emit = defineEmits<{ pick: [index: number] }>()
defineSlots<{ default(props: { option: T; index: number }): unknown }>()
</script>

<style scoped>
@layer ui {
	/* Fills its line in the list; text wraps, reading from the start (as SfMenuItem's rows). */
	.option-list__row {
		inline-size: 100%;
		text-align: start;
		white-space: normal;
	}
}
</style>
