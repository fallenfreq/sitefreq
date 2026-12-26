<template>
	<SfPageShell title="Themes">
		<SfStatusDisplay v-if="isPending" state="loading" />
		<SfStatusDisplay
			v-else-if="isLoadingError"
			state="error"
			message="The themes couldn't be loaded."
		/>
		<!-- The first admin's visit turns a new site's first themes on (stylesheetRebuild.ts). -->
		<SfStatusDisplay
			v-else-if="!themesOn.length"
			state="empty"
			message="This site's design is being set up."
		/>
		<!-- Takes focus when the theme last pressed has gone. -->
		<div v-else ref="page" class="themes sl-stack sf-gap-lg" tabindex="-1">
			<LightAndDark />
			<section
				v-for="{ title, themes } in lists"
				:key="title"
				class="sl-stack sf-gap-md"
				:aria-label="title"
			>
				<h2 class="sf-heading-3">{{ title }}</h2>
				<ThemeCard
					v-for="theme in themes"
					:key="theme.release.themeId"
					ref="cards"
					:theme="theme"
					:locked="isSaving"
					@switch="onEdit(theme, 'switch', onSwitch)"
					@make-main="onEdit(theme, 'menu', onMakeMain)"
					@move="(by) => onEdit(theme, 'menu', (id) => onMove(id, by))"
					@use="
						(version) =>
							onEdit(theme, 'versions', (themeId) => onUse({ themeId, version }))
					"
					@delete="(releaseId, version) => onDelete(theme, releaseId, version)"
				/>
			</section>
			<p v-if="siteThemes?.warnings.more" class="sf-text-sm sf-loudness-1">
				{{ siteThemes.warnings.more }} more
				{{ siteThemes.warnings.more === 1 ? 'warning' : 'warnings' }} couldn't be listed.
			</p>
			<AddTheme :locked="isSaving" />
		</div>
	</SfPageShell>
</template>

<script setup lang="ts">
import AddTheme from '#/components/admin/themes/AddTheme.vue'
import LightAndDark from '#/components/admin/themes/LightAndDark.vue'
import ThemeCard from '#/components/admin/themes/ThemeCard.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { useReloadingMutation } from '#/composables/useReloadingMutation'
import { useThemeCards, type ShownTheme } from '#/composables/useThemeCards'
import { useThemeDraft } from '#/composables/useThemeDraft'
import { announce } from '#/services/announce'
import { showConfirm } from '#/services/promptModal'
import { siteThemesKey } from '#/services/siteThemes'
import { deleteRelease, themesSaveKey } from '#/services/themesSaves'
import { computed, nextTick, useTemplateRef } from 'vue'

// The light and the dark theme, which themes are on, in order, and those that are off. A change is the admin's alone until they
// publish it, from the bar on every page (ThemeDraftBar.vue).
const draft = useThemeDraft()
const { siteThemes, isPending, isLoadingError, isSaving, changes } = draft
const { themesOn, themesOff, onSwitch, onMakeMain, onMove, onUse } = useThemeCards(draft)

const lists = computed(() =>
	[
		{ title: 'On', themes: themesOn.value },
		{ title: 'Off', themes: themesOff.value },
	].filter(({ themes }) => themes.length > 0),
)

// What was pressed may move with its card, or go: focus is given back to it, or to what's nearest, so
// the next press is where the last was.
const page = useTemplateRef('page')
const cards = useTemplateRef<InstanceType<typeof ThemeCard>[]>('cards')
type Control = 'switch' | 'menu' | 'versions'
async function focusTheme(themeId: string, control: Control) {
	await nextTick()
	const card = cards.value?.find((shown) => shown.themeId === themeId)
	if (card) card.focus(control)
	else page.value?.focus()
}

async function onEdit(
	{ release: { themeId } }: ShownTheme,
	control: Control,
	edit: (themeId: string) => void,
) {
	edit(themeId)
	// It shows in the bar, away from what was pressed.
	announce(changes.value || 'No changes to publish')
	await focusTheme(themeId, control)
}

const deletion = useReloadingMutation(siteThemesKey, deleteRelease, themesSaveKey)
async function onDelete(
	{ release: { name, themeId }, versions }: ShownTheme,
	releaseId: string,
	version: string,
) {
	const only = versions.length === 1 ? " It's the only version, so the theme goes with it." : ''
	const isSure = await showConfirm(`Delete ${name} ${version}?${only} This cannot be undone.`, {
		okText: 'Delete',
	})
	if (!isSure) return
	deletion.mutate(releaseId, {
		onSuccess: () => announce(`${name} ${version} deleted`),
		onSettled: () => focusTheme(themeId, 'versions'),
	})
}
</script>

<style scoped>
@layer ui {
	/* A theme's name, and what its file is faulted for, can be any length with no space in it. */
	.themes {
		overflow-wrap: anywhere;
	}
}
</style>
