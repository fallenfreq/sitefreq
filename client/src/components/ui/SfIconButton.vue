<template>
	<SfTooltip :text="tooltip">
		<!-- An icon has no text, so the tooltip is also the button's name. -->
		<SfButton class="sf-icon" :size="size" :aria-label="tooltip" v-bind="$attrs">
			<SfIcon :name="icon" />
		</SfButton>
	</SfTooltip>
</template>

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
		icon: IconName
		tooltip: string
		size?: ButtonSize
	}>(),
	{ size: 'xs' },
)
</script>
