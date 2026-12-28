<template>
	<SiteNav :items="navItems">
		<template #end>
			<DarkModeSwitch />
		</template>
	</SiteNav>
</template>

<script setup lang="ts">
import { DarkModeSwitch, SiteNav, type NavItem } from '@sitefreq/client'

// A link, and a group of two: the checks open the group in the phone menu.
const navItems: NavItem[] = [
	{ title: 'A page in code', icon: 'info', to: '/examples/code-page' },
	{
		title: 'Collections',
		icon: 'dashboard',
		children: [
			{ title: 'First', icon: 'view_comfy', to: '/c/first' },
			{ title: 'Second', icon: 'view_comfy', to: '/c/second' },
		],
	},
]
</script>
