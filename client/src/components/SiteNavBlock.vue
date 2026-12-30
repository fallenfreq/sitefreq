<template>
	<header style="inline-size: 100%">
		<SiteNav :items="siteData.mainMenu">
			<template #brand>
				<RouterLink to="/" class="sf-text-lg">{{ siteData.siteTitle }}</RouterLink>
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
import { RouterLink } from 'vue-router'

// `site-nav`, the platform's nav on a page: the main menu and the site's title, from the Data page, the
// account button and the dark mode switch.
const siteData = useSiteData()
</script>
