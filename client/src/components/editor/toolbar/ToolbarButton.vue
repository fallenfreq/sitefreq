<template>
	<!-- A small toolbar button. mousedown.prevent keeps focus, and so the selection, in the
	     editor; current, disabled and click pass through to SfButton. Its tooltip shows on hover
	     and, for a button without text (an icon, a swatch), is its name. -->
	<SfTooltip v-slot="{ described }" :text="tooltip">
		<SfButton
			class="sf-is-contained"
			:class="{ 'sf-icon': label === undefined }"
			size="xs"
			:aria-label="label === undefined ? tooltip : undefined"
			v-bind="{ ...(label !== undefined && described), ...$attrs }"
			@mousedown.prevent
		>
			<template v-if="label !== undefined">{{ label }}</template>
			<MaterialIcon v-else-if="icon !== undefined">{{ icon }}</MaterialIcon>
			<slot v-else />
		</SfButton>
	</SfTooltip>
</template>

<script setup lang="ts">
import SfTooltip from '#/components/SfTooltip.vue'
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfButton from '#/components/ui/SfButton.vue'
// Attributes (the popover's trigger, current, disabled, click) go to the button, not the tooltip.
defineOptions({ inheritAttrs: false })
// It shows text, an icon (a Material Symbol's name), or what's put in it (a swatch); one of them.
type Shows =
	| { label: string; icon?: never }
	| { icon: string; label?: never }
	| { label?: undefined; icon?: undefined }
defineProps<{ tooltip: string } & Shows>()
</script>
