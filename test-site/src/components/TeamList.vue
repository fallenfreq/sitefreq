<template>
	<ul class="sl-stack">
		<li v-for="{ name, role } in team" :key="name">{{ name }}, {{ role }}</li>
	</ul>
</template>

<script setup lang="ts">
import type { Person } from './people'

// A page component that needs a list, whose type is in another file.
defineProps<{ team: Person[] }>()
</script>
