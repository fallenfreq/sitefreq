<template>
	<SfMenuItem v-if="item.to" :to="item.to">
		<NavIcon :icon="item.icon" />
		{{ item.title }}
	</SfMenuItem>
	<SfMenuItem v-else @click="item.action?.()">
		<NavIcon :icon="item.icon" />
		{{ item.title }}
	</SfMenuItem>
</template>

<script setup lang="ts">
import SfMenuItem from '#/components/ui/SfMenuItem.vue'
import { NavIcon, type NavLink } from './navItems'

// One row in a SiteNav dropdown or narrow menu, or in SideNav's list: icon and title, a link or
// a command.
defineProps<{ item: NavLink }>()
</script>
