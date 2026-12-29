<template>
	<a v-if="typeof to === 'string' && !to.startsWith('/')" :href="to"><slot /></a>
	<RouterLink v-else :to exact-active-class="sf-on-current"><slot /></RouterLink>
</template>

<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'

// A link of the nav's or a menu's to a page, current on it, or to another address (a site's, an
// email's), which Vue Router would take for a path of the app's: its guide's "Extending RouterLink".
defineProps<{ to: RouteLocationRaw }>()
</script>
