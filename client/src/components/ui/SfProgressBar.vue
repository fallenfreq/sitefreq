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

// A bar showing how much of a task is done.
const { value } = defineProps<{
	/** The task, for a screen reader. */
	label: string
	/** How much is done, from 0 to 100. */
	value: number
}>()
const percent = computed(() => Math.min(Math.max(value, 0), 100))
</script>

<style scoped>
@layer ui {
	/* Cuts the fill to the corners the theme gives a track. */
	.progress-bar {
		block-size: 0.75rem;
		overflow: clip;
	}
	.progress-bar-fill {
		block-size: 100%;
	}
}
</style>
