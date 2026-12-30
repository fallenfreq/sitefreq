<script setup lang="ts">
import PromptModal from '#/components/input/PromptModal.vue'
import SfAnnouncer from '#/components/ui/SfAnnouncer.vue'
import SfToasts from '#/components/ui/SfToasts.vue'
import { useIsAdmin } from '#/composables/useIsAdmin'
import { usePublicPageHead } from '#/composables/usePublicPageHead'
import { providePublishedPages } from '#/editor/publishedPage'
import ShownFrame from '#/pageFrames/ShownFrame.vue'
import { useShownFrame } from '#/pageFrames/useShownFrame'
import { useThemeDraftStore } from '#/stores/themeDraftStore'
import { computed, defineAsyncComponent, ref } from 'vue'
import { RouterView, START_LOCATION, useRouter } from 'vue-router'
import { useScrollRestoration } from 'vue-router/experimental'

// What's round every page: its page frame (pageFrames/), or in the editor, its own bars.
providePublishedPages()

// An admin's unpublished theme changes, on every page but the editor, which works from what's
// published. The bar draws the page with them, and visitors never download it.
const isAdmin = useIsAdmin()
const themeDraft = useThemeDraftStore()
// From just before the bar of unpublished changes appears until it has gone.
const draftBarShows = ref(false)
const ThemeDraftBar = defineAsyncComponent(
	() => import('#/components/admin/themes/ThemeDraftBar.vue'),
)

// The site's title, on a page that says no more of itself (its views add theirs).
usePublicPageHead({ route: 'other' })

// Every page's place is kept and put back (router/pagePlace.ts).
useScrollRestoration()

const router = useRouter()
// Until a first page is drawn (the app shows after one that failed too), the address being opened is
// asked about, so a frame doesn't show round the editor, or a page another frame is for, and then go.
const opening = router.resolve(router.options.history.location)
const route = computed(() => {
	const at = router.currentRoute.value
	return at === START_LOCATION ? opening : at
})
// The editor brings its own bars (router/index.ts).
const isEditor = computed(() => route.value.meta.editor === true)
const frame = useShownFrame(route)
</script>

<template>
	<div class="app-frame">
		<template v-if="isEditor">
			<main><RouterView /></main>
			<div class="app-end--editor" />
		</template>
		<ShownFrame v-else :content="frame" />
		<!-- The frame's last child, so at the page's end it follows the footer and covers nothing. The
		     bar comes and goes as the theme draws it; its holder shows only while the bar does, so it
		     adds no gap to the frame. -->
		<div v-show="draftBarShows" class="sl-inset sl-pin-bottom">
			<Transition
				appear
				enter-from-class="sf-is-entering"
				leave-active-class="sf-is-leaving"
				@before-enter="draftBarShows = true"
				@after-leave="draftBarShows = false"
			>
				<ThemeDraftBar v-if="isAdmin && themeDraft.draft && !isEditor" />
			</Transition>
		</div>
	</div>
	<PromptModal />
	<SfToasts />
	<SfAnnouncer />
</template>

<style scoped>
@layer ui {
	/* At least the screen's height, which the frame fills (ShownFrame.vue). */
	.app-frame {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
	}
	main {
		flex: 1;
	}

	/* While writing a page, it scrolls on past its end until its last line sits under the
	   editor's top bar: room to bring the line being written up the screen, and for a panel to
	   open below its button. */
	.app-frame:has(.tiptap[contenteditable='true']) .app-end--editor {
		min-block-size: calc(100dvh - var(--editor-top-bar-height, 0px) - 1lh);
		/* A WebKit workaround (Safari 27): its scroll anchoring, which keeps the line being written
		   still as pictures above it load, works only with a size container somewhere not around
		   the editor (one around it, such as main or html, doesn't do). The site's nav is one, but
		   the editor hides it. This box is beside the page and empty, so no query finds it. Remove
		   once WebKit is fixed (T-075, "Safari's scroll anchoring in the editor"). */
		container-type: inline-size;
	}
}
</style>
