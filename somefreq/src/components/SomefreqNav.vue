<template>
	<SiteNav :items="navItems">
		<template #brand>
			<MothBrand />
		</template>
		<template #end>
			<DarkModeSwitch :light="lightTheme" />
		</template>
	</SiteNav>
</template>

<script setup lang="ts">
import { DarkModeSwitch, signedIn, SiteNav, type NavItem } from '@sitefreq/client'
import { computed } from 'vue'
import { useLightTheme } from '../lilac'
import MothBrand from './brand/MothBrand.vue'

// Somefreq's nav: its menu, the moth brand and the dark mode switch; SiteNav adds the account
// button.
const lightTheme = useLightTheme()
const navItems = computed<NavItem[]>(() => [
	{ title: 'Contact', icon: 'info', to: '/contact' },
	{
		title: 'Portfolio',
		icon: 'dashboard',
		// Somefreq's own seed adds these collections if missing (seed.sql).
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
