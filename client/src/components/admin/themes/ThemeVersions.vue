<template>
	<details class="theme-versions sf sf-text-sm">
		<summary class="sf sf-is-contained sf-on-hover sf-on-active">Versions</summary>
		<ul class="sl-stack sf-gap-xs sf-padding-xs">
			<li
				v-for="{ version, about, change, deletableId } in versions"
				:key="version"
				class="sl-split sl-align-y-center sf-gap-md"
				style="--sl-template: 1fr auto"
			>
				<p>
					{{ version }}
					<span v-if="about" class="sf-loudness-1">{{ about }}.</span>
					<span v-if="change?.withIt.length" class="sf-loudness-1">
						With it: {{ change.withIt.join(', ') }}.
					</span>
				</p>
				<div class="sl-cluster sf-gap-xs">
					<SfButton
						v-if="change"
						size="xs"
						:disabled="locked"
						:aria-label="`${change.isOlder ? 'Go back' : 'Update'} to ${name} ${version}`"
						@click="$emit('use', version)"
						>{{ change.isOlder ? 'Go back' : 'Update' }}</SfButton
					>
					<SfButton
						v-if="deletableId"
						size="xs"
						variant="danger"
						:disabled="locked"
						:aria-label="`Delete ${name} ${version}`"
						@click="$emit('delete', deletableId, version)"
						>Delete</SfButton
					>
				</div>
			</li>
		</ul>
	</details>
</template>

<script setup lang="ts">
import SfButton from '#/components/ui/SfButton.vue'
import type { ShownVersion } from '#/composables/useThemeCards'

// A theme's versions, to go to another of them, or delete one nothing uses.
defineProps<{
	/** The theme's name. */
	name: string
	versions: ShownVersion[]
	/** Nothing can be changed for now. */
	locked: boolean
}>()
defineEmits<{ use: [version: string]; delete: [releaseId: string, version: string] }>()
</script>
