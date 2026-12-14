<template>
	<!-- The one button. The theme styles every button.sf; this sets the defaults and
	     behaviour. Other attributes, listeners and classes pass through to the button. -->
	<button
		ref="el"
		:type="type"
		class="btn sf sf-on-disabled"
		:class="[
			loudness && `sf-loudness-${loudness}`,
			variant && `sf-variant-${variant}`,
			size && `sf-size-${size}`,
			{
				'sf-on-current': current || pressed,
				'sf-is-loading': loading,
				'sf-on-hover': !isDisabled,
			},
		]"
		:disabled="disabled && !loading"
		:aria-pressed="pressed"
		:aria-current="current || undefined"
		:aria-disabled="loading || undefined"
		:aria-busy="loading || undefined"
		@click.capture="onPress"
		@focus="onFocus"
	>
		<slot />
	</button>
</template>

<script lang="ts">
/**
 * The button, which the theme draws. Other attributes, listeners and classes go to the button
 * itself. Its type is "button" unless it says otherwise, so it never submits a form by accident.
 */
export default {}
</script>

<script setup lang="ts">
import { announce } from '#/services/announce'
import { computed, ref, watch } from 'vue'

export type ButtonLoudness = 1 | 2 | 3
export type ButtonVariant =
	'featured' | 'primary' | 'danger' | 'warning' | 'success' | 'info' | 'alt-1'
export type ButtonSize = '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'
export interface ButtonProps {
	/**
	 * How much attention it asks for, from 1 (the least) to 3 (the most, a screen's main action).
	 * No loudness means the theme's plain button.
	 */
	loudness?: ButtonLoudness | undefined
	/** Its role, which the theme shows: danger for one that destroys something, and so on. */
	variant?: ButtonVariant | undefined
	/** Its size. No size means the theme's normal button size. */
	size?: ButtonSize | undefined
	/**
	 * Marks it as the current one of a set (the block you're in, the open tab, the selected type);
	 * screen readers hear it as current. Something that's on is `pressed`.
	 */
	current?: boolean
	/**
	 * Makes it a toggle: true is on, false is off, and screen readers hear which. It shows on like
	 * `current`. Leave it out for a button that isn't a toggle.
	 */
	pressed?: boolean | undefined
	/**
	 * Waiting on its action: shows as busy and can't be pressed again, and screen readers hear
	 * "Loading". The click (mouse, touch, Enter, Space, a form submitting) is stopped before any
	 * handler runs; handlers on other events (mousedown, keydown) are yours to guard. It stays
	 * focusable while busy, even with `disabled` set, as a disabled button drops focus.
	 */
	loading?: boolean
	/** Can't be pressed. */
	disabled?: boolean
	/**
	 * What it does in a form: "submit" submits the form it sits in. HTML's own default is "submit";
	 * this one's is "button".
	 */
	type?: 'button' | 'submit' | 'reset'
}

const {
	loudness,
	variant,
	size,
	current = false,
	pressed = undefined,
	loading = false,
	disabled = false,
	type = 'button',
} = defineProps<ButtonProps>()
defineSlots<{
	/** Its words, and an icon if it has one. */
	default?(): unknown
}>()

const isDisabled = computed(() => disabled || loading)

// Tell screen readers the button they're on is busy (aria-busy alone is mostly not read):
// when it goes busy while focused, and when focus lands on it while busy (tabbing to it, or
// focus coming back from a dialog). Busy buttons elsewhere on the page stay quiet.
const el = ref<HTMLButtonElement | null>(null)
watch(
	() => loading,
	(busy) => {
		if (busy && el.value && el.value === document.activeElement) announce('Loading')
	},
)
const onFocus = () => {
	if (loading) announce('Loading')
}

// Runs before the consumer's click. While busy it stops that click (and a submit button
// submitting); otherwise it makes sure the pressed button has focus.
const onPress = (event: MouseEvent) => {
	if (loading) {
		event.preventDefault()
		event.stopImmediatePropagation()
		return
	}
	// Safari and Firefox on macOS don't focus a clicked button: focus falls to whatever
	// around it can hold focus (the page, a scroll area, a popover). Take it, as other
	// browsers do, so the button in use is the focused one (the busy announcement relies on
	// that). A button that keeps focus elsewhere on purpose (mousedown.prevent) leaves it
	// there: focus stayed on something that doesn't contain the button.
	const button = el.value
	const active = document.activeElement
	if (button && active !== button && (!active || active.contains(button))) {
		button.focus({ preventScroll: true })
	}
}
</script>

<style scoped>
@layer ui {
	/* Icon and text sit in a row, centred. :where() keeps this as weak as a rule can be,
	   so wherever a button sits (a menu, a table cell) can line its contents up otherwise. */
	:where(.btn) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--sf-gap, var(--sf-spacing-2xs));
		white-space: nowrap;
	}
}
</style>
