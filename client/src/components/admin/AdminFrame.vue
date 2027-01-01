<template>
	<SideNav :items="pages" label="Admin">
		<RouterView />
	</SideNav>
</template>

<script setup lang="ts">
import SideNav from '#/components/SideNav.vue'
import { RouterView } from 'vue-router'

// The admin pages' frame: each admin page in a nav of them all (the admin route's component,
// routes.ts).
const pages = [
	{ title: 'Pages', icon: 'description', to: '/admin/pages' },
	{ title: 'Page frames', icon: 'web_asset', to: '/admin/frames' },
	{ title: 'Pictures', icon: 'image', to: '/admin/pictures' },
	{ title: 'Tags', icon: 'sell', to: '/admin/collections' },
	{ title: 'Data', icon: 'database', to: '/admin/data' },
	{ title: 'Email', icon: 'mail', to: '/admin/email' },
	{ title: 'Logs', icon: 'receipt_long', to: '/admin/logs' },
	{ title: 'Hosting', icon: 'cloud', to: '/admin/hosting' },
	{
		title: 'Themes',
		icon: 'palette',
		to: '/admin/themes',
		children: [{ title: 'Theme states', to: '/admin/themes/states' }],
	},
]
</script>
