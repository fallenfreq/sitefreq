<template>
	<BasicFooter :title="siteData.siteTitle">
		<template v-if="$slots['default']" #default><slot /></template>
	</BasicFooter>
</template>

<script setup lang="ts">
import BasicFooter from '#/components/BasicFooter.vue'
import { useSiteData } from '#/siteData/siteData'

// `site-footer`, the platform's footer on a page: the copyright line, then what's written in it.
const siteData = useSiteData()
defineSlots<{ default?(): unknown }>()
</script>
