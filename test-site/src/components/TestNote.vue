<template>
	<aside :data-tone="tone"><slot /></aside>
</template>

<script setup lang="ts">
// The test site's own page component: a box holding blocks, with one setting of its own, shown
// where the checks read it.
withDefaults(defineProps<{ tone?: 'plain' | 'loud' }>(), { tone: 'plain' })
</script>
