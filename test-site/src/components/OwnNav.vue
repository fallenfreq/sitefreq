<template>
	<nav aria-label="Main">
		<ul>
			<li><RouterLink to="/">Home</RouterLink></li>
			<li v-for="link in accountLinks" :key="link.title">
				<RouterLink v-if="link.to" :to="link.to">{{ link.title }}</RouterLink>
				<button v-else type="button" @click="link.action?.()">{{ link.title }}</button>
			</li>
		</ul>
	</nav>
</template>

<script setup lang="ts">
import { accountLinks } from '@sitefreq/client'

// A nav of the site's own, not built on SiteNav: it draws the account links as plain links, as a
// site may (docs/sites.md, "Its settings").
</script>
