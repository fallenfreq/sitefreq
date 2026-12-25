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
		<template v-else>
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
					:locked="isEnding"
					@switch="onEdit(theme, 'switch', onSwitch)"
					@make-main="onEdit(theme, 'menu', onMakeMain)"
					@move="(by) => onEdit(theme, 'menu', (id) => onMove(id, by))"
				/>
			</section>
		</template>
	</SfPageShell>
</template>

<script setup lang="ts">
import ThemeCard from '#/components/admin/themes/ThemeCard.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { useThemeDraft, type ShownTheme } from '#/composables/useThemeDraft'
import { announce } from '#/services/announce'
import { computed, nextTick, useTemplateRef } from 'vue'

// Which themes are on, in order, and those that are off. A change is the admin's alone until they
// publish it, from the bar on every page (ThemeDraftBar.vue).
const {
	isPending,
	isLoadingError,
	themesOn,
	themesOff,
	isEnding,
	changes,
	onSwitch,
	onMakeMain,
	onMove,
} = useThemeDraft()

const lists = computed(() =>
	[
		{ title: 'On', themes: themesOn.value },
		{ title: 'Off', themes: themesOff.value },
	].filter(({ themes }) => themes.length > 0),
)

// A change moves its theme's card, and focus is lost as it moves: it's given back to what was
// pressed, so the next press is where the last was.
const cards = useTemplateRef<InstanceType<typeof ThemeCard>[]>('cards')
async function onEdit(
	{ release: { themeId } }: ShownTheme,
	control: 'switch' | 'menu',
	edit: (themeId: string) => void,
) {
	edit(themeId)
	// It shows in the bar, away from what was pressed.
	announce(changes.value || 'No changes to publish')
	await nextTick()
	cards.value?.find((card) => card.themeId === themeId)?.focus(control)
}
</script>
