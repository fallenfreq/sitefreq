<template>
	<component :is="draws" v-if="draws" class="sl-bleed" />
</template>

<script setup lang="ts">
import { framePageDraws } from '#/pageFrames/framePageDraws'
import { inject, provide } from 'vue'

// `frame-page`: where each page goes in a page frame. It reaches the frame's edges, so a page's own
// margins line up with the frame's; in a column beside something it stays in its column. What it
// draws draws no other in it.
const draws = inject(framePageDraws, null)
provide(framePageDraws, null)
</script>

<style>
@layer ui {
	/* The page margin keeps a page off what's above and below it in its frame. */
	.page-document > [data-frame-page]:not(:first-child),
	.page-document > [data-frame-page] + * {
		margin-block-start: var(--sf-spacing_page);
	}
	.page-document > [data-frame-page]:last-child {
		margin-block-end: var(--sf-spacing_page);
	}
}
</style>
