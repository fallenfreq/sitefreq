<template>
	<ul>
		<li v-for="collection in collections" :key="collection.tagId">{{ collection.name }}</li>
	</ul>
</template>

<script setup lang="ts">
// The test site's page component that reads data as it's drawn: the published collections, by name.
// A page holding it isn't drawn ahead of time, as a drawing reads only what its address reads
// (T-279), which the checks read (client/e2e/drawing.spec.ts).
import { trpc } from '@sitefreq/client'
import { useQuery } from '@tanstack/vue-query'

const { data: collections } = useQuery({
	queryKey: ['tags', 'public'],
	queryFn: () => trpc.publicTags.list.query(),
})
</script>
