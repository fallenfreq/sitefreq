<script setup lang="ts">
import BasicFooter from '#/components/BasicFooter.vue'
import DarkModeSwitch from '#/components/DarkModeSwitch.vue'
import PromptModal from '#/components/input/PromptModal.vue'
import PageMarks from '#/components/PageMarks'
import SiteNav from '#/components/SiteNav.vue'
import SfAnnouncer from '#/components/ui/SfAnnouncer.vue'
import SfToasts from '#/components/ui/SfToasts.vue'
import { useSyntaxHighlighting } from '#/composables/editor/syntaxHighlighting'
import { useIsAdmin } from '#/composables/useIsAdmin'
import { usePublicPageHead } from '#/composables/usePublicPageHead'
import { useSiteData } from '#/siteData/siteData'
import { useSiteSettings } from '#/siteSettings'
import { useThemeDraftStore } from '#/stores/themeDraftStore'
import { computed, defineAsyncComponent } from 'vue'
import { RouterLink, RouterView, START_LOCATION, useRouter } from 'vue-router'
import { useScrollRestoration } from 'vue-router/experimental'

// The frame around every page, for now the only one, and the site's settings it draws: its nav (else
// SiteNav with the main menu, the brand and the dark mode switch), the brand in that SiteNav (else the
// site's title, linking home) and its footer (else the plain footer with the title).
const { navigation, brand, footer } = useSiteSettings()
const siteData = useSiteData()

// An admin's unpublished theme changes, on every page but the editor, which works from what's
// published. The bar draws the page with them, and visitors never download it.
const isAdmin = useIsAdmin()
const themeDraft = useThemeDraftStore()
const ThemeDraftBar = defineAsyncComponent(
	() => import('#/components/admin/themes/ThemeDraftBar.vue'),
)

// The site's title, on a page that says no more of itself (its views add theirs).
usePublicPageHead({ route: 'other' })

// Code block colours on every page, not only in the editor.
useSyntaxHighlighting()
// Every page's place is kept and put back (router/pagePlace.ts).
useScrollRestoration()

const router = useRouter()
// The editor brings its own bars (router/index.ts). Until a first page is drawn (the app shows
// after one that failed too), the address being opened is asked about, so the header doesn't show
// on the editor and then go.
const opening = router.resolve(router.options.history.location)
const isEditor = computed(() => {
	const at = router.currentRoute.value
	return (at === START_LOCATION ? opening : at).meta.editor === true
})
</script>

<template>
	<div class="app-frame">
		<header v-if="!isEditor" class="app-header sl-inset">
			<component :is="navigation" v-if="navigation" />
			<SiteNav v-else :items="siteData.mainMenu">
				<template #brand>
					<component :is="brand" v-if="brand" />
					<RouterLink v-else to="/" class="sf-text-lg">{{
						siteData.siteTitle
					}}</RouterLink>
				</template>
				<template #end>
					<DarkModeSwitch />
				</template>
			</SiteNav>
		</header>

		<main>
			<PageMarks><RouterView /></PageMarks>
		</main>

		<div class="app-end" :class="{ 'app-end--editor': isEditor }">
			<template v-if="!isEditor">
				<component :is="footer" v-if="footer" class="app-footer" />
				<BasicFooter v-else :title="siteData.siteTitle" class="app-footer" />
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

	/* While writing a page, it scrolls on past its end until its last line sits under the
	   editor's top bar: room to bring the line being written up the screen, and for a panel to
	   open below its button. */
	.app-frame:has(.tiptap[contenteditable='true']) .app-end--editor {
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
