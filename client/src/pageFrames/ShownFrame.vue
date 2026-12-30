<template>
	<!-- As a page in its shell: an inset, with the frame's blocks as its items. -->
	<div class="shown-frame sl-inset">
		<div class="page-content">
			<div :class="PAGE_DOCUMENT"><DrawnFrame /></div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { useIsAdmin } from '#/composables/useIsAdmin'
import { PAGE_DOCUMENT } from '#/editor/pageDocument'
import type { InvalidContent } from '#/editor/pageRenderer/index'
import { usePublishedPage } from '#/editor/publishedPage'
import FrameOutlet from '#/pageFrames/FrameOutlet.vue'
import { framePageDraws } from '#/pageFrames/framePageDraws'
import { platformFrame } from '#/pageFrames/frames'
import { notify } from '#/services/toast'
import { computed, provide, watch, type FunctionalComponent } from 'vue'

// The app's page in its frame. One that can't be drawn (it holds a block of a component the site no
// longer has) gives way to the platform's own, so a page always shows, and an admin is told.
const props = defineProps<{
	/** The frame's content, as a page's. */
	content: unknown
}>()

provide(framePageDraws, FrameOutlet)
const draw = usePublishedPage()
const drawn = computed(() => {
	let refusal: InvalidContent | undefined
	const blocks = draw(props.content, (why) => (refusal = why))
	return { blocks: blocks ?? draw(platformFrame), refusal }
})
const DrawnFrame: FunctionalComponent = () => drawn.value.blocks

const isAdmin = useIsAdmin()
watch(
	() => isAdmin.value && drawn.value.refusal,
	(refusal) => {
		if (!refusal) return
		console.error("This page's frame can't be shown:", refusal)
		notify({
			message:
				"This page's frame can't be shown, as it holds a block the site no longer has. The page is in Sitefreq's own frame instead.",
			variant: 'warning',
			duration: 0,
		})
	},
	{ immediate: true },
)
</script>

<style>
@layer ui {
	/* The frame is at least the screen, and the page takes the room its other blocks leave, so a
	   footer sits at the bottom under a short page. Only where the page isn't in another block. */
	.shown-frame {
		flex: 1;
		grid-template-rows: minmax(min-content, 1fr);
		align-content: stretch;
		padding-block-start: var(--sf-spacing_page);
	}
	.shown-frame > .page-content {
		display: flex;
		flex-direction: column;
	}
	.shown-frame > .page-content > .page-document {
		flex: 1;
	}
	.shown-frame > .page-content > .page-document:has(> [data-frame-page]) {
		display: flex;
		flex-direction: column;
	}
	.shown-frame > .page-content > .page-document > [data-frame-page] {
		flex: 1;
	}
	/* In a column, blocks that take their own width on a page would be stretched, and ones that centre
	   themselves would shrink to what's in them. */
	.shown-frame > .page-content > .page-document > :is(img, table) {
		align-self: start;
	}
	.shown-frame > .page-content > .page-document > :is(hr, .sl-center) {
		inline-size: 100%;
	}
}
</style>
