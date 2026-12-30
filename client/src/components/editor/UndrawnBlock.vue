<template>
	<div class="sf sf-depth-1 sf-size-sm">
		<p class="sf-loudness-1">{{ name }}</p>
		<slot />
	</div>
</template>

<script setup lang="ts">
// Holds the place, in the editor, of a component block that can't be drawn as it hasn't a setting it needs
// (giveSettings.ts): its name, and what's in it, still to be edited. What's wrong is on it as any
// block's warning is.
defineProps<{ name: string }>()
</script>
