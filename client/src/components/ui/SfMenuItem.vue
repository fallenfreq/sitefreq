<template>
	<!-- One line of pieces (an icon, the text, then `end` at the far end), squeezed to fit, so
	     only the text wraps, beside the icon. -->
	<component
		:is="root.is"
		v-bind="root.attrs"
		class="menu-item sf-menu-item sf-is-contained sl-cluster sl-squeeze sl-align-x-start sf-gap-xs"
	>
		<slot />
		<span v-if="$slots['end']" class="menu-item__end"><slot name="end" /></span>
	</component>
</template>

<script setup lang="ts">
import AppLink from '#/components/AppLink.vue'
import { computed, type Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import SfButton, { type ButtonProps } from './SfButton.vue'

// One row of a menu (SfMenu), in its own <li>. Four kinds, each its own element; a mixture (a
// link that's pressed, a label with a variant) is a type error:
// - a command: a button (SfButton), with its variant, current, pressed and disabled;
// - a link (`to`): current when it's the page; to another site, a plain one;
// - a setting (`as="label"`): a label holding its control in `end`, so pressing anywhere on
//   the row works the control;
// - a group's heading (`as="summary"`), in the group's <details>.
// Every row wears sf-menu-item, so a theme can draw rows by it. Classes, attributes and
// listeners land on the row. No size: rows take the theme's control padding.
interface NotCommand {
	variant?: never
	current?: never
	pressed?: never
	disabled?: never
}
type CommandRow = Pick<ButtonProps, 'variant' | 'current' | 'pressed' | 'disabled'> & {
	to?: never
	as?: never
}
type LinkRow = NotCommand & { to: RouteLocationRaw; as?: never }
type SettingRow = NotCommand & { as: 'label'; to?: never }
type GroupHeadingRow = NotCommand & { as: 'summary'; to?: never }

// `pressed` stays undefined when left out: a boolean makes SfButton a toggle, and Vue turns a
// boolean left out into false.
const {
	to,
	as,
	variant,
	current = false,
	pressed = undefined,
	disabled = false,
} = defineProps<CommandRow | LinkRow | SettingRow | GroupHeadingRow>()

// Pressed down shows on every row but a disabled one. SfButton gives a command row its own
// sf and hover; a link row is drawn as a button (sf-button), so it has the same base look; a
// label has no base style, so it wears no sf.
const root = computed((): { is: Component | string; attrs: Record<string, unknown> } => {
	if (to !== undefined)
		return {
			is: AppLink,
			attrs: { to, class: 'sf sf-button sf-on-hover sf-on-active' },
		}
	if (as === 'label') return { is: 'label', attrs: { class: 'sf-on-hover sf-on-active' } }
	if (as === 'summary') return { is: 'summary', attrs: { class: 'sf sf-on-hover sf-on-active' } }
	return {
		is: SfButton,
		attrs: { variant, current, pressed, disabled, class: { 'sf-on-active': !disabled } },
	}
})
</script>

<style scoped>
@layer ui {
	/* Fills its line in the menu; text wraps, reading from the start. */
	.menu-item {
		inline-size: 100%;
		text-align: start;
		white-space: normal;
	}
	.menu-item__end {
		display: inline-flex;
		flex-shrink: 0;
		margin-inline-start: auto;
	}

	/* A group's heading: the row's own `end` (a chevron) stands in for the browser's marker. */
	summary.menu-item {
		list-style: none;
	}
	summary.menu-item::-webkit-details-marker {
		display: none;
	}
}
</style>
