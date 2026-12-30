<template>
	<section :data-loud="loud">
		<p>{{ names.join(' and ') }}</p>
		<slot />
	</section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

// A page component that needs a list and holds blocks. It takes less of each person than TeamList does.
const props = defineProps<{ team: { name: string }[]; loud?: boolean }>()
const names = computed(() => props.team.map(({ name }) => name))
</script>
