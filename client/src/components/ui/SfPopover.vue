<template>
	<slot v-if="!anchor" name="trigger" v-bind="trigger" />
	<div
		v-bind="$attrs"
		:id="id"
		ref="box"
		:popover="anchor ? 'manual' : 'auto'"
		class="popover-box sf-depth-2 sf-is-overlay"
		:data-align="align"
		:style="boxStyle"
		@beforetoggle="onBeforeToggle"
		@toggle="onToggle"
		@click="onClick"
	>
		<!-- What's in it scrolls here, not on the box: the theme's fade is a mask, which on the
		     box would fade its edge and let the page show through. -->
		<div
			ref="scrollArea"
			class="sl-scroll-y"
			:class="{ 'sf-is-overflow-top': overflowTop, 'sf-is-overflow-bottom': overflowBottom }"
		>
			<slot />
		</div>
	</div>
</template>

<script setup lang="ts">
import { useAnchorFallback } from '#/composables/useAnchorFallback'
import { useScrollOverflow } from '#/composables/useScrollOverflow'
import { computed, onMounted, ref, useId, watch } from 'vue'

// A box that opens from a button, over everything, and closes on Esc or a click outside
// (the browser's own popover). The consumer's own button opens it: spread the trigger slot
// props onto it. The box follows the trigger in the DOM, so Tab moves from the trigger into
// the content, and it still inherits from where it sits (colour, context selectors).
// v-model:open is optional: it reports every open and close (trigger, Esc, a click
// outside) before the box paints, and setting it opens or closes the box from script.
// Classes given to SfPopover land on the box — e.g. a size. Never give the box a display
// class (sl-stack…): it would show the closed popover. Nest the layout inside instead.
// It's as tall as its content, up to the screen less its trigger; past that its content
// scrolls, with the theme's fade where there's more.
// Given an anchor, it has no trigger: it's placed against that element by the same rules, and
// only v-model:open opens and closes it (a manual popover: Esc and a click outside don't), for
// a box its owner opens and closes, such as the editor's slash menu.
defineOptions({ inheritAttrs: false })
const props = withDefaults(
	defineProps<{
		// What it's placed against when no trigger of its own opens it: the anchor-name the
		// consumer's CSS gives that element, and the element itself, for browsers without
		// anchor positioning.
		anchor?: { name: string; element: () => Element | null }
		// Which edge of the trigger the box lines up with.
		align?: 'start' | 'end'
		// Close when a link or button inside is clicked — for menus of actions.
		closeOnClick?: boolean
		// A CSS length it's never taller than; the screen still wins where it's shorter.
		maxHeight?: string | undefined
	}>(),
	{ align: 'start', closeOnClick: false },
)

const id = useId()
const triggerAnchor = `--${id}`
const trigger = { popovertarget: id, style: `anchor-name: ${triggerAnchor}` }
// The limit is always written, so a popover inside another doesn't take on its limit.
const boxStyle = computed(
	() =>
		`position-anchor: ${props.anchor?.name ?? triggerAnchor}; --popover-max-height: ${props.maxHeight ?? '100dvh'}`,
)

const open = defineModel<boolean>('open', { default: false })
const box = ref<HTMLElement | null>(null)
const scrollArea = ref<HTMLElement | null>(null)
const { top: overflowTop, bottom: overflowBottom } = useScrollOverflow(scrollArea)

// Between beforetoggle and toggle the box is changing state; Vue's watcher runs in that
// gap, so it goes by the state on its way rather than calling show/hide a second time.
let changingTo: boolean | null = null
const onBeforeToggle = (event: Event) => {
	changingTo = (event as ToggleEvent).newState === 'open'
	open.value = changingTo
}
const onToggle = () => {
	changingTo = null
	sync()
}

// Only act when the box is out of step: removing a shown box hides it without any event.
const sync = () => {
	const el = box.value
	if (!el?.isConnected || (changingTo ?? el.matches(':popover-open')) === open.value) return
	if (open.value) el.showPopover()
	else el.hidePopover()
}
watch(open, sync)
onMounted(sync)

// Browsers without anchor positioning get the CSS's placement from script, with its spacing.
useAnchorFallback(
	box,
	() =>
		props.anchor
			? props.anchor.element()
			: document.querySelector(`[popovertarget="${CSS.escape(id)}"]`),
	() => ({
		side: 'bottom',
		align: props.align,
		gap: 'var(--sf-spacing-2xs)',
		edge: 'var(--sf-spacing_page)',
		wide: true,
		fitScreen: true,
		maxBlockSize: props.maxHeight,
	}),
	() => scrollArea.value,
)

const onClick = (event: MouseEvent) => {
	if (props.closeOnClick && (event.target as Element).closest('a, button'))
		(event.currentTarget as HTMLElement).hidePopover()
}
</script>

<style scoped>
@layer ui {
	/* Below the trigger, lined up with its edge; else the other edge, else above. A box
	   too wide for either side spans the screen width instead, centred on the trigger and
	   slid back on screen at the edges. The box keeps its content width, so it moves on
	   rather than squeezing into a narrow gap. Where it fits nowhere, it stays where it last
	   fitted (else below) and scrolling the page brings it into view: it's never taller than
	   the screen less its trigger, so it fits once the trigger reaches a screen edge. Not at
	   the end of a page, which only the editor lets you scroll past (App.vue). Chrome
	   tries only five fallbacks, the fewest the spec allows, so the list stops at five.
	   Without anchor positioning, useAnchorFallback places it by the same rules. */
	@supports (position-area: block-end) {
		.popover-box {
			margin: 0;
			margin-block-start: var(--sf-spacing-2xs);
			inline-size: max-content;
			max-block-size: min(
				var(--popover-max-height),
				calc(100dvh - anchor-size(block) - 2 * var(--sf-spacing-2xs))
			);
			position-area: block-end span-inline-end;
			position-try-fallbacks:
				flip-inline,
				flip-block,
				flip-block flip-inline,
				--popover-below-wide,
				--popover-above-wide;
		}

		.popover-box[data-align='end'] {
			position-area: block-end span-inline-start;
		}
	}

	/* Open, the box is a column that clips (the browser's own popover style would scroll it), and
	   its scroll area shrinks to the box's limit and scrolls. The area spans the box's padding
	   (the box's own, which isn't inherited by itself), so what's at the edge keeps its room (a
	   focus ring) and the fade reaches the edge. */
	.popover-box:popover-open {
		display: flex;
		flex-direction: column;
		overflow: clip;
	}
	.popover-box > .sl-scroll-y {
		min-block-size: 0;
		--sf-padding: inherit;
		margin: calc(-1 * var(--sf-padding));
		padding: var(--sf-padding);
	}
}

/* The wide options: here 100% is the screen width, less the page margin each side. */
@position-try --popover-below-wide {
	position-area: block-end span-all;
	margin: var(--sf-spacing-2xs) var(--sf-spacing_page) 0;
	max-inline-size: calc(100% - 2 * var(--sf-spacing_page));
}

@position-try --popover-above-wide {
	position-area: block-start span-all;
	margin: 0 var(--sf-spacing_page) var(--sf-spacing-2xs);
	max-inline-size: calc(100% - 2 * var(--sf-spacing_page));
}
</style>

<style>
/* The consumer's trigger, positioned: Safari 26 places a box anchored to an unpositioned element
   in a fixed bar (the floating toolbar, a sheet) as though the bar scrolled with the page. A
   theme's own position wins; only static would bring that back. */
@layer ui {
	:where([popovertarget]) {
		position: relative;
	}
}
</style>
