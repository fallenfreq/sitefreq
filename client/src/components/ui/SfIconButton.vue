<template>
	<SfTooltip :text="tooltip">
		<!-- An icon has no text, so the tooltip is also the button's name. -->
		<SfButton class="sf-icon" :size="size" :aria-label="tooltip" v-bind="$attrs">
			<SfIcon :name="icon" />
		</SfButton>
	</SfTooltip>
</template>

<script lang="ts">
/**
 * A button showing only an icon, with a tooltip that is also its name for screen readers. It
 * takes SfButton's props too (`loudness`, `disabled`…), which go to the button.
 */
export default {}
</script>

<script setup lang="ts">
import SfTooltip from '#/components/SfTooltip.vue'
import SfButton from '#/components/ui/SfButton.vue'
import SfIcon from '#/components/ui/SfIcon.vue'
import type { ButtonSize } from './SfButton.vue'
import type { IconName } from './SfIcon.vue'

// Attributes and SfButton props (loudness, disabled, …) go to the button, not the tooltip.
defineOptions({ inheritAttrs: false })
withDefaults(
	defineProps<{
		/** The icon it shows. */
		icon: IconName
		/** What it does, in a few words: its tooltip, and its name for screen readers. */
		tooltip: string
		/** Its size, as SfButton's. */
		size?: ButtonSize
	}>(),
	{ size: 'xs' },
)
</script>
