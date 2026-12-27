<script setup lang="ts">
import BasicFooter from '#/components/BasicFooter.vue'
import PromptModal from '#/components/input/PromptModal.vue'
import SiteNav from '#/components/SiteNav.vue'
import SfAnnouncer from '#/components/ui/SfAnnouncer.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import SfToasts from '#/components/ui/SfToasts.vue'
import { useSyntaxHighlighting } from '#/composables/editor/syntaxHighlighting'
import { useIsAdmin } from '#/composables/useIsAdmin'
import { useSiteSettings } from '#/siteSettings'
import { useThemeDraftStore } from '#/stores/themeDraftStore'
import { computed, defineAsyncComponent, ref } from 'vue'
import {
	isNavigationFailure,
	NavigationFailureType,
	RouterLink,
	RouterView,
	START_LOCATION,
	useRouter,
} from 'vue-router'
import { useScrollRestoration } from 'vue-router/experimental'

// The frame around every page, for now the only one, and the site's settings it draws: its nav
// (else SiteNav with the brand), the brand in that SiteNav (else the title, linking home) and its
// footer (else the plain footer with the title).
const { title, navigation, brand, footer } = useSiteSettings()

// An admin's unpublished theme changes, on every page but the editor, which works from what's
// published. The bar draws the page with them, and visitors never download it.
const isAdmin = useIsAdmin()
const themeDraft = useThemeDraftStore()
const ThemeDraftBar = defineAsyncComponent(
	() => import('#/components/admin/themes/ThemeDraftBar.vue'),
)

// Code block colours on every page, not only in the editor.
useSyntaxHighlighting()
// Every page's place is kept and put back (router/pagePlace.ts).
useScrollRestoration()

const router = useRouter()
// The editor brings its own bars (router/index.ts). Until the first page is known, the address
// being opened is asked about, so the header doesn't show on the editor and then go.
const opening = router.resolve(router.options.history.location)
const isEditor = computed(() => {
	const at = router.currentRoute.value
	return (at === START_LOCATION ? opening : at).meta.editor === true
})

// The first page says "Loading…" while its code arrives, once the page has been loading 200 ms
// (Vue's default delay for an async component), so a fast load never flashes it. Before the app
// started, the site's page said it (docs/sites.md, "Its page"); mounting the app replaced that.
// Until the first page is drawn (one given up for a link clicked meanwhile is drawn when that is)
// or has failed; one refused as aborted is on its way to sign in, still loading. Later pages are
// unchanged: the one before stays.
const firstPageLoading = ref(true)
router.isReady().then(
	() => (firstPageLoading.value = false),
	(error: unknown) => {
		if (!isNavigationFailure(error, NavigationFailureType.aborted))
			firstPageLoading.value = false
	},
)
const waitLeft = 200 - performance.now()
const waited = ref(waitLeft <= 0)
if (waitLeft > 0) setTimeout(() => (waited.value = true), waitLeft)
</script>

<template>
	<div class="app-frame">
		<header v-if="!isEditor" class="app-header sl-inset">
			<component :is="navigation" v-if="navigation" />
			<SiteNav v-else :items="[]">
				<template #brand>
					<component :is="brand" v-if="brand" />
					<RouterLink v-else to="/" class="sf-text-lg">{{ title }}</RouterLink>
				</template>
			</SiteNav>
		</header>

		<main>
			<SfStatusDisplay v-if="firstPageLoading && waited" state="loading" />
			<RouterView />
		</main>

		<div class="app-end">
			<template v-if="!isEditor">
				<component :is="footer" v-if="footer" class="app-footer" />
				<BasicFooter v-else :title class="app-footer" />
			</template>
		</div>
		<ThemeDraftBar v-if="isAdmin && themeDraft.draft && !isEditor" />
	</div>
	<PromptModal />
	<SfToasts />
	<SfAnnouncer />
</template>

<style scoped>
@layer ui {
	/* Header, page and footer fill at least the screen; the page takes the spare height so
	   the footer sits at the bottom on short pages. The page margin is the room between them,
	   as above the header and at the sides, so a page adds no top or bottom room of its own. */
	.app-frame {
		display: flex;
		flex-direction: column;
		gap: var(--sf-spacing_page);
		min-height: 100dvh;
	}
	main {
		flex: 1;
	}
	.app-header {
		padding-block-start: var(--sf-spacing_page);
	}

	/* While writing, the page scrolls on past its end until its last line sits under the
	   editor's top bar: room to bring the line being written up the screen, and for a panel to
	   open below its button. */
	.app-frame:has(.tiptap[contenteditable='true']) .app-end {
		min-block-size: calc(
			100dvh - var(--sf-spacing_page) - var(--editor-top-bar-height, 0px) - 1lh
		);
		/* A WebKit workaround (Safari 27): its scroll anchoring, which keeps the line being written
		   still as pictures above it load, works only with a size container somewhere not around
		   the editor (one around it, such as main or html, doesn't do). The site's nav is one, but
		   the editor hides it. This box is beside the page and empty, so no query finds it. Remove
		   once WebKit is fixed (T-075, "Safari's scroll anchoring in the editor"). */
		container-type: inline-size;
	}
}
</style>
