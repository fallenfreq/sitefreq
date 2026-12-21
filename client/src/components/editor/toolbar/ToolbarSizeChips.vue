<template>
	<div class="size-chips">
		<span class="sf-loudness-1">{{ themeSize ? label : 'Not a theme size' }}</span>
		<div class="size-chips-row">
			<SfChip
				size="xs"
				:selected="value === null && !ownSize"
				@mousedown.prevent
				@click="$emit('pick', null)"
			>
				none
			</SfChip>
			<SfChip
				v-for="size in options"
				:key="size.name"
				size="xs"
				:selected="value === size.name"
				@mousedown.prevent
				@click="$emit('pick', size.name)"
			>
				{{ size.label }}
			</SfChip>
		</div>
	</div>
</template>

<script setup lang="ts">
import SfChip from '#/components/SfChip.vue'
import type { TokenChoice } from '#/stores/themeTokensStore'
import { computed } from 'vue'

// A row of the theme's sizes for one setting, after "none", which takes the setting off.
const props = defineProps<{
	/** The setting's name, shown while what the block wears is one of the theme's sizes, or none. */
	label: string
	/** The theme's sizes (rangeChoices). */
	options: readonly TokenChoice[]
	/** The size the block wears, as its class names it, or null for none. One the theme doesn't
	 * have lights no chip. */
	value: string | null
	/** The block has a size of its own in its inline style, so "none" isn't lit either. */
	ownSize?: boolean
}>()

defineEmits<{ pick: [size: string | null] }>()

// Said here for every size tool, as the colour picker says "Not a theme colour" for every colour
// tool: a size class the theme has no size for, or one in the block's inline style, isn't one.
const themeSize = computed(
	() =>
		!props.ownSize
		&& (props.value === null || props.options.some(({ name }) => name === props.value)),
)
</script>

<style scoped>
@layer ui {
	.size-chips {
		display: flex;
		flex-direction: column;
		gap: var(--sf-gap, var(--sf-spacing-2xs));
	}

	.size-chips-row {
		display: flex;
		align-items: center;
		gap: var(--sf-gap, var(--sf-spacing-2xs));
		flex-wrap: wrap;
	}
}
</style>
