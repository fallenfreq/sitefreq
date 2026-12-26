<template>
	<div class="own-themes sl-stack sf-gap-sm">
		<p v-if="pageThemes.drawn?.isPreview">
			You're seeing unpublished changes to the site's themes. You can pick your own once
			they're published or discarded.
		</p>
		<SfStatusDisplay v-else-if="isPending" state="loading" />
		<SfStatusDisplay
			v-else-if="!pickable"
			state="error"
			message="The themes couldn't be loaded."
		/>
		<template v-else>
			<label v-for="{ label, mode } in lists" :key="mode" class="sl-stack sf-gap-2xs">
				<span class="sf-text-sm">{{ label }}</span>
				<select
					class="sf sf-field"
					:value="own[mode] ?? ''"
					@change="
						darkMode.pickOwn(
							mode,
							($event.target as HTMLSelectElement).value || undefined,
						)
					"
				>
					<option value="">The site's ({{ siteName[mode] }})</option>
					<option v-for="theme in choices[mode]" :key="theme.class" :value="theme.class">
						{{ theme.name }}
					</option>
				</select>
			</label>
			<p class="sf-text-sm sf-loudness-1">Only you see these, in this browser.</p>
		</template>
	</div>
</template>

<script setup lang="ts">
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { usePickableThemes } from '#/services/siteThemes'
import { useDarkModeStore } from '#/stores/darkModeStore'
import { usePageThemesStore } from '#/stores/pageThemesStore'
import { computed } from 'vue'

// A person's own light and dark themes, in place of the site's: on the dark mode switch by a right
// click, and on the Account page.
type Mode = 'light' | 'dark'
const lists: { label: string; mode: Mode }[] = [
	{ label: 'Light theme', mode: 'light' },
	{ label: 'Dark theme', mode: 'dark' },
]

const { data: pickable, isPending } = usePickableThemes()
const darkMode = useDarkModeStore()
const pageThemes = usePageThemesStore()

const own = computed(() => ({ light: darkMode.ownLight, dark: darkMode.ownDark }))
const siteName = computed(() => {
	const nameOf = (themeClass: string | undefined) =>
		pickable.value?.find((theme) => theme.class === themeClass)?.name ?? 'none'
	return { light: nameOf(pageThemes.drawn?.light), dark: nameOf(pageThemes.dark) }
})
// Never one theme for both: each list leaves out the one the other has.
const choices = computed(() => {
	const without = (themeClass: string | undefined) =>
		(pickable.value ?? []).filter((theme) => theme.class !== themeClass)
	return { light: without(darkMode.dark), dark: without(darkMode.light) }
})
</script>

<style scoped>
@layer ui {
	/* A theme's name can be longer than the screen is wide. */
	.own-themes,
	label,
	select {
		max-inline-size: 100%;
	}
}
</style>
