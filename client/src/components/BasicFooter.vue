<template>
	<footer class="basic-footer sl-stack sf-gap-md sf-boundary-top">
		<small class="sf-text-sm sf-loudness-1">
			&copy; {{ year }} {{ title }}. All rights reserved.
		</small>
		<div v-if="$slots['default']" class="sl-cluster sf-gap-md">
			<slot />
		</div>
	</footer>
</template>

<script lang="ts">
/** A plain footer: the site's copyright line, then what the site puts in it. */
export default {}
</script>

<script setup lang="ts">
defineProps<{
	/** The site's name, in the copyright line: `useSiteSettings().title`. */
	title: string
}>()
defineSlots<{
	/** Links and switches, in a row under the copyright line. */
	default?(): unknown
}>()

const year = new Date().getFullYear()
</script>

<style scoped>
@layer ui {
	/* Cross-axis centre for the flex-column stack (align-items on flex-col is horizontal).
	   Vertical padding is component-owned — footer has no surface class to pull it from. */
	.basic-footer {
		align-items: center;
		padding-block: var(--sf-spacing-md);
	}
}
</style>
