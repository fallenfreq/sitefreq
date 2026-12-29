<template>
	<SiteNav :items="items" />
</template>

<script setup lang="ts">
import { SiteNav, type NavItem } from '@sitefreq/client'
import { markRaw } from 'vue'
import BasketCount from './BasketCount.vue'

// A nav of the site's own built on SiteNav, with a link whose icon is a component of the site's.
const items: NavItem[] = [
	{
		title: 'Shop',
		children: [{ title: 'Basket, 3 items', to: '/', icon: markRaw(BasketCount) }],
	},
]
</script>
