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
						class="sf-status sf-single-line sf-size-2xs sf-loudness-2 sf-variant-primary"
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
	</article>
</template>

<script setup lang="ts">
import SfMenuItem from '#/components/ui/SfMenuItem.vue'
import SfOverflowMenu from '#/components/ui/SfOverflowMenu.vue'
import SfSwitch from '#/components/ui/SfSwitch.vue'
import type { ShownTheme } from '#/composables/useThemeDraft'
import { DARK_THEME_CLASS } from '#/constants/theme'
import { computed, ref, useId } from 'vue'

// One of the site's themes, on or off: what it is, and what can be done with it.
const { theme, locked = false } = defineProps<{
	theme: ShownTheme
	/** Nothing can be changed for now. */
	locked?: boolean
}>()
defineEmits<{ switch: []; makeMain: []; move: [by: -1 | 1] }>()

const card = ref<HTMLElement | null>(null)
defineExpose({
	themeId: computed(() => theme.release.themeId),
	/** Focuses its switch or its menu's button, for whoever pressed it before the card moved; the
	 * other when that one's gone or can't be pressed, else the card. */
	focus(control: 'switch' | 'menu') {
		const [first, second] = ['[role="switch"]', '[popovertarget]'].map((selector) =>
			card.value?.querySelector<HTMLElement>(`${selector}:not(:disabled)`),
		)
		const target = control === 'switch' ? (first ?? second) : (second ?? first)
		;(target ?? card.value)?.focus()
	},
})

const nameId = useId()
const whyId = useId()

const about = computed(() => {
	const { author, activationClass } = theme.release
	const by = author === null ? 'Made on this site.' : `By ${author}.`
	if (theme.isMain) return `${by} Styles the whole site.`
	if (activationClass === DARK_THEME_CLASS) return `${by} Styles the site in dark mode.`
	return `${by} Styles the parts of a page with the class ${activationClass ?? ''}.`
})
const whyNot = computed(
	() => `Can't be turned ${theme.isOn ? 'off' : 'on'}. ${theme.switchRefusal ?? ''}.`,
)
</script>
