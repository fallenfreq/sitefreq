<template>
	<span
		class="material-symbols-rounded sf-icon material-icon"
		:role="label ? 'img' : undefined"
		:aria-label="label"
		:aria-hidden="label ? undefined : 'true'"
		translate="no"
		><slot
	/></span>
</template>

<script setup lang="ts">
// A Material Symbols icon, by the name put in it. The name is text the font draws as the icon, so
// it's hidden from screen readers, which would read it out ("expand_more"): the words beside it
// or the name of the button it's in say what it is. A browser's translation leaves it as it is:
// a translated name ("développer_plus") isn't one the font draws.
defineProps<{
	/** What a screen reader calls it, for an icon that says something nothing else does. */
	label?: string | undefined
}>()
</script>

<style scoped>
.material-icon {
	user-select: none;
	-webkit-user-select: none;
}
</style>
