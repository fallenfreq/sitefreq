<template>
	<section class="sl-stack sf-gap-md" aria-label="Add a theme">
		<div class="sl-cluster sf-gap-sm">
			<SfButton
				ref="add"
				:disabled="locked"
				:loading="adding.isPending.value"
				@click="picker?.click()"
				>Add theme</SfButton
			>
			<p class="sf-text-sm sf-loudness-1">
				From a theme file. It's added off, for you to turn on.
			</p>
			<!-- The browser's own file picker, which the button opens. -->
			<input
				ref="picker"
				type="file"
				accept=".json,application/json"
				aria-label="Theme file"
				hidden
				@change="onPicked"
			/>
		</div>
		<!-- Kept until closed, as nothing stores what an install said. -->
		<div v-if="outcome" class="sf-depth-1 sl-stack sf-gap-sm" :class="outcome.boxClasses">
			<div class="sl-split sl-align-y-center sf-gap-md" style="--sl-template: 1fr auto">
				<p ref="said" tabindex="-1">{{ outcome.said }}</p>
				<SfIconButton
					icon="x"
					tooltip="Close"
					class="sf-is-contained"
					:loudness="1"
					@click="onClose"
				/>
			</div>
			<ul v-if="outcome.notes.length" class="sf sf-text-sm">
				<li
					v-for="({ piece, cause }, index) in outcome.notes.slice(0, MOST_NOTES)"
					:key="index"
				>
					{{ piece }}: {{ cause }}
				</li>
				<li v-if="outcome.notes.length > MOST_NOTES">
					And {{ outcome.notes.length - MOST_NOTES }} more like these.
				</li>
			</ul>
		</div>
	</section>
</template>

<script setup lang="ts">
import SfButton from '#/components/ui/SfButton.vue'
import SfIconButton from '#/components/ui/SfIconButton.vue'
import { useReloadingMutation } from '#/composables/useReloadingMutation'
import { siteThemesKey } from '#/services/siteThemes'
import { addTheme, themesSaveKey } from '#/services/themesSaves'
import { computed, ref, useTemplateRef, watch } from 'vue'

// Adds a theme from its file, off, and says what an install's checks found in it.
defineProps<{
	/** Nothing can be changed for now. */
	locked: boolean
}>()

const picker = useTemplateRef('picker')
const said = useTemplateRef('said')
const add = useTemplateRef('add')
const fileName = ref('')
// A broken file can hold thousands of the same fault: enough to see what's wrong.
const MOST_NOTES = 30
const adding = useReloadingMutation(siteThemesKey, addTheme, themesSaveKey)

function onPicked() {
	const input = picker.value
	const file = input?.files?.[0]
	if (!input || !file) return
	fileName.value = file.name
	adding.mutate(file)
	// So the same file, once changed, can be picked again.
	input.value = ''
}

function onClose() {
	adding.reset()
	const button: unknown = add.value?.$el
	if (button instanceof HTMLElement) button.focus()
}

const outcome = computed(() => {
	const added = adding.data.value
	if (!added) return undefined
	if (added.state === 'refused')
		return {
			said: `${fileName.value} wasn't added.`,
			boxClasses: 'sf-loudness-2 sf-variant-danger',
			notes: added.reasons,
		}
	const { name, version, warnings } = added
	return warnings.length === 0
		? { said: `${name} ${version} added. Visitors see no change.`, boxClasses: '', notes: [] }
		: {
				said: `${name} ${version} added, with ${warnings.length === 1 ? 'a warning' : 'warnings'}. Visitors see no change.`,
				boxClasses: 'sf-loudness-2 sf-variant-warning',
				notes: warnings,
			}
})
// Read out, and scrolled to, with what follows it next.
watch(outcome, () => said.value?.focus(), { flush: 'post' })
</script>
