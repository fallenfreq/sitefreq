<template>
	<section class="sl-stack sf-gap-md" aria-labelledby="light-and-dark">
		<h2 id="light-and-dark" class="sf-heading-3">Light and dark</h2>
		<p class="sf-loudness-1">
			What everyone gets once it's published. People start in the one their device asks for,
			and the dark mode switch changes to the other. With no dark theme, the site is never
			dark. Each can be the main theme or one built on it.
		</p>
		<div class="sl-cluster sf-gap-md">
			<label class="sf">
				Light theme
				<select v-model="light" class="sf sf-field" :disabled="isSaving">
					<option v-for="{ id, name } in choices" :key="id" :value="id">
						{{ name }}
					</option>
				</select>
			</label>
			<label class="sf">
				Dark theme
				<select v-model="dark" class="sf sf-field" :disabled="isSaving">
					<option :value="undefined">None</option>
					<option v-for="{ id, name } in darkChoices" :key="id" :value="id">
						{{ name }}
					</option>
				</select>
			</label>
		</div>
	</section>
</template>

<script setup lang="ts">
import { useThemeDraft } from '#/composables/useThemeDraft'
import { announce } from '#/services/announce'
import { themesForModes, type ModeThemes } from '@sitefreq/api/enabledList'
import { computed } from 'vue'

// Which of the themes that are on the site is drawn in, in light and in dark: a change as any other on
// the themes page, the admin's alone until it's published.
const { wanted, releases, isSaving, changes, pick } = useThemeDraft()

const choices = computed(() =>
	themesForModes(wanted.value.list, releases.value).map((id) => ({
		id,
		name: releases.value.find(({ themeId }) => themeId === id)?.name ?? id,
	})),
)
// The light one can't be the dark one too. Picked as the light one, the dark one is, and there's none.
const darkChoices = computed(() => choices.value.filter(({ id }) => id !== light.value))

function onPick(modes: ModeThemes) {
	pick(modes)
	// It shows in the bar, away from what was changed.
	announce(changes.value || 'No changes to publish')
}
const light = computed({
	get: () => wanted.value.modes.light ?? wanted.value.list[0]?.themeId,
	set: (id) => onPick({ light: id }),
})
const dark = computed({
	get: () => wanted.value.modes.dark,
	set: (id) => onPick({ dark: id }),
})
</script>

<style scoped>
@layer ui {
	/* A theme's name can be longer than the screen is wide. */
	label,
	select {
		max-inline-size: 100%;
	}
}
</style>
