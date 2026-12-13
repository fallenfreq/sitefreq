<template>
	<SiteNav :items="navItems">
		<template #brand>
			<MothBrand />
		</template>
		<template #end>
			<DarkModeSwitch />
		</template>
	</SiteNav>
</template>

<script setup lang="ts">
import { DarkModeSwitch, signedIn, SiteNav, type NavItem } from '@sitefreq/client'
import { computed } from 'vue'
import MothBrand from './brand/MothBrand.vue'

// Somefreq's nav: its menu, the moth brand and the dark mode switch; SiteNav adds the account
// button.
const navItems = computed<NavItem[]>(() => [
	{ title: 'Contact', icon: 'info', to: '/contact' },
	{
		title: 'Portfolio',
		icon: 'dashboard',
		// The seed adds these collections if missing (MENU_COLLECTIONS in api/scripts/seed.mjs).
		children: [
			{ title: 'Branding', icon: 'view_comfy', to: '/c/branding' },
			{
				title: 'Software Development',
				icon: 'view_comfy',
				to: '/c/software-development',
			},
		],
	},
	{
		title: 'Demo',
		icon: 'science',
		// The editor demo is open to anyone; the map needs sign-in (its route, main.ts).
		children: [
			{ title: 'Editor', icon: 'edit_note', to: '/demo/editor' },
			...(signedIn.value ? [{ title: 'Map', icon: 'map', to: '/demo/map' }] : []),
		],
	},
])
</script>
