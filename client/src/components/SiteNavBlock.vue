<template>
	<header style="inline-size: 100%">
		<SiteNav :items="menu ?? siteData.mainMenu" :label="label">
			<template #brand>
				<RouterLink v-if="siteData.siteLogo" to="/" class="site-nav-block__logo-link">
					<img
						:src="siteData.siteLogo"
						:alt="siteData.siteTitle"
						class="site-nav-block__logo"
					/>
				</RouterLink>
				<RouterLink v-else to="/" class="sf-text-lg">{{ siteData.siteTitle }}</RouterLink>
			</template>
			<template #end>
				<DarkModeSwitch />
			</template>
		</SiteNav>
	</header>
</template>

<script setup lang="ts">
import DarkModeSwitch from '#/components/DarkModeSwitch.vue'
import SiteNav from '#/components/SiteNav.vue'
import { useSiteData } from '#/siteData/siteData'
import type { Menu } from '@sitefreq/shared/menu'
import { RouterLink } from 'vue-router'

// `site-nav`, the platform's nav on a page: the main menu, or one of its own, and the site's logo, or else its
// title, from the Data page, the account button and the dark mode switch. A second nav on a page needs a name
// of its own, as screen readers list a page's navs by name.
defineProps<{
	/** Its links and groups. Without it, the main menu. */
	menu?: Menu
	/** The name screen readers announce for it. Without one, Main. */
	label?: string
}>()
const siteData = useSiteData()
</script>

<style scoped>
@layer ui {
	/* The link is the logo's box, so its focus ring goes round the logo, with no line's space below it. */
	.site-nav-block__logo-link {
		display: inline-block;
		max-inline-size: 100%;
		vertical-align: middle;
	}
	/* One height whatever the picture's own size, as wide as its shape, and shrunk whole where there's less
	   room. */
	.site-nav-block__logo {
		display: block;
		block-size: 2rem;
		inline-size: auto;
		max-inline-size: 100%;
		object-fit: contain;
	}
}
</style>
