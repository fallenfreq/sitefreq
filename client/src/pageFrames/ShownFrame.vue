<template>
	<!-- As a page in its shell: an inset, with the frame's blocks as its items. -->
	<div class="shown-frame sl-inset" :style="room">
		<div class="page-content">
			<div :class="PAGE_DOCUMENT"><DrawnBlocks :blocks="drawn.toPage" /></div>
		</div>
		<div v-if="drawn.below" class="page-content">
			<div :class="PAGE_DOCUMENT"><DrawnBlocks :blocks="drawn.below" /></div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { useIsAdmin } from '#/composables/useIsAdmin'
import { PAGE_DOCUMENT } from '#/editor/pageDocument'
import { InvalidContent } from '#/editor/pageRenderer/index'
import { usePublishedPage } from '#/editor/publishedPage'
import FrameOutlet from '#/pageFrames/FrameOutlet.vue'
import { framePageDraws } from '#/pageFrames/framePageDraws'
import { platformFrame } from '#/pageFrames/frames'
import { splitAtPage } from '#/pageFrames/splitAtPage'
import { notify } from '#/services/toast'
import { computed, provide, watch, type FunctionalComponent, type VNodeArrayChildren } from 'vue'

// The app's page in its frame. One that can't be drawn (it holds a block of a component the site no
// longer has) gives way to the platform's own, so a page always shows, and an admin is told.
const props = defineProps<{
	/** The frame's content, as a page's. */
	content: unknown
}>()

provide(framePageDraws, FrameOutlet)
const draw = usePublishedPage()

// The frame in two documents, so what's below the page can sit at the bottom of the screen under a short
// one, and every block is laid out as on any page. Not split above it: a nav pinned to the top
// (sl-pin-top) stays only within the document it's in.
function drawFrame(content: unknown, refused: (refusal: InvalidContent) => void) {
	const split = splitAtPage(content)
	if (!split) {
		refused(new InvalidContent('It has no place for a page'))
		return null
	}
	const toPage = draw(split.toPage, refused)
	const below = split.below && draw(split.below, refused)
	if (!toPage || (split.below && !below)) return null
	return { toPage, below, isPageTopLevel: split.isPageTopLevel }
}
const drawn = computed(() => {
	let refusal: InvalidContent | undefined
	const frame =
		drawFrame(props.content, (why) => (refusal = why))
		?? drawFrame(platformFrame, () => undefined)
	if (!frame) throw new Error("The platform's own page frame can't be drawn")
	return { ...frame, refusal }
})
// The page margin keeps a page off what's below it, as in the editor (FramePage.vue), or off the end of
// the screen with nothing there; a block it's in is as far from what's below as any block is.
const room = computed(() => ({
	rowGap: drawn.value.isPageTopLevel ? 'var(--sf-spacing_page)' : 'var(--sf-spacing-md)',
	paddingBlockEnd: drawn.value.below ? undefined : 'var(--sf-spacing_page)',
}))
const DrawnBlocks: FunctionalComponent<{ blocks: VNodeArrayChildren }> = ({ blocks }) => blocks
DrawnBlocks.props = ['blocks']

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
	/* The frame is at least the screen, and what's down to the page takes the height the rest leaves, so
	   a footer sits at the bottom under a short page. */
	.shown-frame {
		flex: 1;
		grid-template-rows: minmax(min-content, 1fr);
		grid-auto-rows: auto;
		padding-block-start: var(--sf-spacing_page);
	}
}
</style>
