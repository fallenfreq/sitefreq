<template>
	<div
		role="progressbar"
		:aria-label="label"
		:aria-valuenow="Math.round(percent)"
		aria-valuemin="0"
		aria-valuemax="100"
		class="progress-bar sf-track sf-boundary"
	>
		<div class="progress-bar-fill sf-bg-primary_ink" :style="{ inlineSize: `${percent}%` }" />
	</div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

// A bar showing how much of something is done or used: an upload, or on a page, a fundraising target.
const { value, max = 100 } = defineProps<{
	/** What it measures, for a screen reader. */
	label: string
	/** How much is done or used, out of `max`. */
	value: number
	/** What `value` is out of. Without it, 100. One of 0 or less shows an empty bar. */
	max?: number
}>()
const percent = computed(() => (max > 0 ? Math.min(Math.max(value / max, 0), 1) * 100 : 0))
</script>

<style scoped>
@layer ui {
	/* Cuts the fill to the corners the theme gives a track. */
	/* It fills its box's width, and has a width of its own, as the browser's <progress> has, where a box is as
	   wide as what's in it (a Cover, a cluster), or it would be none. */
	.progress-bar {
		min-inline-size: 10em;
		block-size: 0.75rem;
		overflow: clip;
	}
	.progress-bar-fill {
		block-size: 100%;
	}
}
</style>
