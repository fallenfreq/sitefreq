<template>
	<div class="page-shell sl-inset sf-gap-lg">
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
/**
 * A page's frame: its title with its actions in a row, which wraps when they don't fit, then the
 * page. With no title, header or actions, the row is left out.
 */
export default {}
</script>

<script setup lang="ts">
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
