<template>
	<div class="page-shell sf-gap-lg" :class="marginsGiven ? 'sl-stack' : 'sl-inset'">
		<!-- None for a stored page: its content brings its own title. -->
		<div
			v-if="title || $slots['header'] || $slots['actions']"
			class="page-header sl-cluster sf-gap-sm"
		>
			<!-- `header` replaces the plain title when a page needs more (e.g. an avatar). -->
			<slot name="header">
				<h1 class="sf-heading-1">{{ title }}</h1>
			</slot>
			<slot name="actions" />
		</div>
		<slot />
	</div>
</template>

<script lang="ts">
import { type InjectionKey, inject, provide } from 'vue'

/**
 * A page's frame: its title with its actions in a row, which wraps when they don't fit, then the
 * page. With no title, header or actions, the row is left out. It's the page's inset, its side
 * margins, unless it sits in a side nav, which gives them: there it's one side of the page, not
 * the page, and stacks its parts without margins of its own.
 */
export default {}

/**
 * Provided `true` by a box that gives the page's side margins to what it holds, so the page frame
 * inside it adds none. Each frame provides `false` to its own content, so it reaches only the
 * nearest frame: a stored page shown inside keeps its margins.
 */
export const sideMarginsGiven: InjectionKey<boolean> = Symbol('sideMarginsGiven')
</script>

<script setup lang="ts">
const marginsGiven = inject(sideMarginsGiven, false)
provide(sideMarginsGiven, false)

defineProps<{
	/** The page's title, as its heading. */
	title?: string
}>()
defineSlots<{
	/** In place of the title, for a page that needs more than words (an avatar). */
	header?(): unknown
	/** Buttons for the page, at the row's end. */
	actions?(): unknown
	/** The page. */
	default?(): unknown
}>()
</script>

<style scoped>
@layer ui {
	/* Title-left / actions-right with wrap on narrow viewports.
	   sl-cluster covers flex + wrap + gap; component picks justification + alignment. */
	.page-header {
		justify-content: space-between;
		align-items: center;
	}
}
</style>
