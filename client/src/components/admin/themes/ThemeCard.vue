<template>
	<article
		ref="card"
		class="sf-depth-1 sl-stack sf-gap-sm"
		:aria-labelledby="nameId"
		tabindex="-1"
	>
		<div class="sl-split sl-align-y-center sf-gap-md" style="--sl-template: 1fr auto">
			<div class="sl-stack sf-gap-2xs">
				<div class="sl-cluster sf-gap-xs">
					<h3 :id="nameId" class="sf-heading-4">{{ theme.release.name }}</h3>
					<span class="sf-text-sm sf-loudness-1">{{ theme.release.version }}</span>
					<span
						v-if="theme.isMain"
						class="sf-status sf-single-line sf-size-2xs sf-loudness-2"
						>Main theme</span
					>
				</div>
				<p class="sf-text-sm sf-loudness-1">{{ about }}</p>
				<p v-if="theme.switchRefusal" :id="whyId" class="sf-text-sm">
					{{ whyNot }}
				</p>
			</div>
			<div class="sl-cluster sf-gap-xs">
				<SfSwitch
					:model-value="theme.isOn"
					:disabled="locked || theme.switchRefusal !== undefined"
					:aria-label="theme.release.name"
					:aria-describedby="theme.switchRefusal ? whyId : undefined"
					@update:model-value="$emit('switch')"
				/>
				<SfOverflowMenu
					v-if="!locked && (theme.canBeMain || theme.canMoveUp || theme.canMoveDown)"
					:tooltip="`Actions for ${theme.release.name}`"
					class="sf-text-sm"
				>
					<li v-if="theme.canBeMain">
						<SfMenuItem @click="$emit('makeMain')">Make it the main theme</SfMenuItem>
					</li>
					<li v-if="theme.canMoveUp">
						<SfMenuItem @click="$emit('move', -1)">Move up</SfMenuItem>
					</li>
					<li v-if="theme.canMoveDown">
						<SfMenuItem @click="$emit('move', 1)">Move down</SfMenuItem>
					</li>
				</SfOverflowMenu>
			</div>
		</div>
		<div v-if="theme.update" class="sl-cluster sf-gap-sm">
			<p class="sf-text-sm">{{ updateWords }}</p>
			<SfButton
				v-if="theme.update.refusal === undefined"
				size="xs"
				:loudness="2"
				variant="primary"
				:disabled="locked"
				:aria-label="`Update ${theme.release.name} to ${theme.update.version}`"
				@click="$emit('use', theme.update.version)"
				>Update</SfButton
			>
		</div>
		<details
			v-for="found in foundBoxes"
			:key="found.many"
			class="sf sf-depth-1 sf-loudness-2 sf-text-sm"
			:class="found.variant"
		>
			<summary class="sf sf-is-contained sf-on-hover sf-on-active">
				{{ found.messages.length }}
				{{ found.messages.length === 1 ? found.one : found.many }}
			</summary>
			<ul class="sf">
				<li v-for="message in found.messages" :key="message">{{ message }}</li>
			</ul>
		</details>
		<ThemeVersions
			v-if="theme.versions.length"
			:name="theme.release.name"
			:versions="theme.versions"
			:locked="locked"
			@use="$emit('use', $event)"
			@delete="(releaseId, version) => $emit('delete', releaseId, version)"
		/>
	</article>
</template>

<script setup lang="ts">
import ThemeVersions from '#/components/admin/themes/ThemeVersions.vue'
import SfButton from '#/components/ui/SfButton.vue'
import SfMenuItem from '#/components/ui/SfMenuItem.vue'
import SfOverflowMenu from '#/components/ui/SfOverflowMenu.vue'
import SfSwitch from '#/components/ui/SfSwitch.vue'
import type { ShownTheme } from '#/composables/useThemeCards'
import { isPlatformTheme } from '@sitefreq/api/platformReleases'
import { computed, ref, useId } from 'vue'

// One of the site's themes, on or off: what it is, and what can be done with it.
const { theme, locked = false } = defineProps<{
	theme: ShownTheme
	/** Nothing can be changed for now. */
	locked?: boolean
}>()
defineEmits<{
	switch: []
	makeMain: []
	move: [by: -1 | 1]
	/** Go to this version, newer or older. */
	use: [version: string]
	delete: [releaseId: string, version: string]
}>()

const CONTROLS = {
	switch: '[role="switch"]:not(:disabled)',
	menu: '[popovertarget]',
	versions: '.theme-versions > summary',
}
const card = ref<HTMLElement | null>(null)
defineExpose({
	themeId: computed(() => theme.release.themeId),
	/** Focuses the control last pressed in it, for whoever pressed it before the card changed: another
	 * of its controls when that one's gone or can't be pressed, else the card. */
	focus(control: keyof typeof CONTROLS) {
		const found = [CONTROLS[control], ...Object.values(CONTROLS)]
			.map((selector) => card.value?.querySelector<HTMLElement>(selector))
			.find(Boolean)
		;(found ?? card.value)?.focus()
	},
})

const nameId = useId()
const whyId = useId()

const about = computed(() => {
	const { themeId, activationClass } = theme.release
	// Not the author its file names, which nobody has checked.
	const from = isPlatformTheme(themeId) ? 'Comes with Sitefreq. ' : ''
	if (theme.isMain) return `${from}Styles the whole site.`
	if (theme.isDark) return `${from}Styles the site in dark mode.`
	if (theme.isLight) return `${from}Styles the site in light mode.`
	return `${from}Styles the parts of a page with the class ${activationClass ?? ''}.`
})
const updateWords = computed(() => {
	if (!theme.update) return ''
	const { version, withIt, refusal, comesWith } = theme.update
	if (refusal !== undefined && comesWith !== undefined)
		return `${version} comes with ${comesWith}'s update.`
	if (refusal !== undefined) return `${version} is out, but can't be used yet. ${refusal}.`
	return `${version} is ready.${withIt.length > 0 ? ` With it: ${withIt.join(', ')}.` : ''}`
})
// What the build visitors have found, errors before warnings, each kind in a box of its own.
const foundBoxes = computed(() =>
	[
		{ variant: 'sf-variant-danger', one: 'error', many: 'errors', messages: theme.errors },
		{
			variant: 'sf-variant-warning',
			one: 'warning',
			many: 'warnings',
			messages: theme.warnings,
		},
	].filter(({ messages }) => messages.length > 0),
)
const whyNot = computed(
	() => `Can't be turned ${theme.isOn ? 'off' : 'on'}. ${theme.switchRefusal ?? ''}.`,
)
</script>
