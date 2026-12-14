<template>
	<button
		type="button"
		class="sf sf-chip sf-single-line sf-on-disabled"
		:class="[
			size && `sf-size-${size}`,
			hover && !disabled && 'sf-on-hover',
			(current || pressed) && 'sf-on-current',
			selected && 'sf-on-selected',
		]"
		:disabled="disabled"
		:aria-pressed="pressed"
	>
		<slot />
	</button>
</template>

<script lang="ts">
/** A chip: a small button standing for something a person entered, picked or can act on. */
export default {}
</script>

<script setup lang="ts">
const { hover = true, pressed = undefined } = defineProps<{
	/** Its size, from the tightest to the largest. No size means the theme's normal chip size. */
	size?: '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'
	/** Marks it as the one that's on right now, of a set. */
	current?: boolean
	/**
	 * Makes it a toggle (a filter that's on or off); screen readers hear which. Shows on like
	 * `current`. Leave it out for a chip that isn't a toggle.
	 */
	pressed?: boolean | undefined
	/** Marks it as the option a setting is set to, out of several. */
	selected?: boolean
	/** Shows when the pointer is over it. False for a chip that does nothing when pressed. */
	hover?: boolean
	/** Can't be pressed; drops `hover`, like SfButton. */
	disabled?: boolean
}>()
defineSlots<{
	/** Its words. */
	default?(): unknown
}>()
</script>
