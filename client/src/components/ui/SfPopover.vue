<template>
	<slot v-if="!anchor" name="trigger" v-bind="trigger" />
	<div
		v-bind="$attrs"
		:id="id"
		ref="box"
		:popover="anchor ? 'manual' : 'auto'"
		class="popover-box sf-depth-2 sf-is-overlay"
		:class="comingAndGoing"
		:data-align="align"
		:data-placement="placement"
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

<script lang="ts">
/**
 * A box that opens over everything, below what opens it (or to its right) and lined up with its edge,
 * else wherever it fits, and never taller than the screen: past that, what's in it scrolls, with the theme's
 * fade where there's more. A button of the site's own opens it, given the `trigger` slot's props;
 * Esc and a click outside close it (the browser's own popover), and so does a drag begun outside.
 * Given an `anchor` instead, it's placed against that element and only `open` opens and closes it,
 * for a box its owner opens and closes, such as suggestions under a field. Classes given to it go to
 * the box (a size); never a display class (`sl-stack`), which would show it closed: put the layout
 * inside it.
 */
export default {}
</script>
<script setup lang="ts">
import { useAnchorFallback } from '#/composables/useAnchorFallback'
import { usePopoverComingAndGoing } from '#/composables/usePopoverComingAndGoing'
import { useScrollOverflow } from '#/composables/useScrollOverflow'
import { computed, onMounted, onUnmounted, ref, useId, watch } from 'vue'

// The box follows the trigger in the DOM, so Tab moves from the trigger into the content, and it
// still inherits from where it sits (colour, context selectors).
defineOptions({ inheritAttrs: false })
const props = withDefaults(
	defineProps<{
		/**
		 * What it's placed against, with no trigger of its own: the `anchor-name` the site's CSS
		 * gives that element, and the element itself, which browsers without anchor positioning
		 * place it by. Both must be the same element.
		 */
		anchor?: { name: string; element: () => Element | null }
		/** Which edge of the trigger (or the anchor) it lines up with. */
		align?: 'start' | 'end'
		/**
		 * Where it opens, if it fits. To the right is for a tall trigger, as the handle of a table's
		 * row, which below it or above it could be off the screen; it lines up with the trigger's top.
		 */
		placement?: 'bottom' | 'right'
		/** Closes when a link or button in it is pressed, for a menu of actions. */
		closeOnClick?: boolean
		/** A CSS length it's never taller than; the screen still wins where it's shorter. */
		maxHeight?: string | undefined
	}>(),
	{ align: 'start', placement: 'bottom', closeOnClick: false },
)
defineSlots<{
	/**
	 * The button that opens it, given the slot's props (`v-bind`). Not shown with an `anchor`.
	 */
	trigger?(props: { popovertarget: string; style: string }): unknown
	/** What it holds. */
	default?(): unknown
}>()

const id = useId()
const triggerAnchor = `--${id}`
const trigger = { popovertarget: id, style: `anchor-name: ${triggerAnchor}` }
// The limit is always written, so a popover inside another doesn't take on its limit.
const boxStyle = computed(
	() =>
		`position-anchor: ${props.anchor?.name ?? triggerAnchor}; --popover-max-height: ${props.maxHeight ?? '100dvh'}`,
)

/**
 * Whether it's open (`v-model:open`): told of every open and close (the trigger, Esc, a click
 * outside) before the box paints, and setting it opens or closes the box.
 */
const open = defineModel<boolean>('open', { default: false })
const box = ref<HTMLElement | null>(null)
const scrollArea = ref<HTMLElement | null>(null)
const { top: overflowTop, bottom: overflowBottom } = useScrollOverflow(scrollArea)
const comingAndGoing = usePopoverComingAndGoing(box)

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

// A drag begun outside closes it, as a click there does. The browser waits for the press to be let
// go, which it doesn't hear of in a drag, so the box would stay over what's dragged across.
const onDragStart = (event: DragEvent) => {
	if (!props.anchor && event.target instanceof Node && !box.value?.contains(event.target))
		open.value = false
}
onMounted(() => window.addEventListener('dragstart', onDragStart))
onUnmounted(() => window.removeEventListener('dragstart', onDragStart))

// Browsers without anchor positioning get the CSS's placement from script, with its spacing.
useAnchorFallback(
	box,
	() =>
		props.anchor
			? props.anchor.element()
			: document.querySelector(`[popovertarget="${CSS.escape(id)}"]`),
	() => ({
		side: props.placement,
		gap: 'var(--sf-spacing-2xs)',
		...(props.placement === 'bottom'
			? { align: props.align, edge: 'var(--sf-spacing_page)', wide: true }
			: { align: 'start', edge: '0px' }),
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
	   The trigger counts as 50dvh tall while its height isn't known, as for a moment in WebKit
	   when the box's look changes (its fade ends): without a limit everything in the box fits,
	   which would scroll it back to its top. A shorter box for that moment keeps its place.
	   Without anchor positioning, useAnchorFallback places it by the same rules. */
	@supports (position-area: block-end) {
		.popover-box {
			margin: 0;
			margin-block-start: var(--sf-spacing-2xs);
			inline-size: max-content;
			max-block-size: min(
				var(--popover-max-height),
				calc(100dvh - anchor-size(block, 50dvh) - 2 * var(--sf-spacing-2xs))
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

		/* To its right, lined up with its top, else its bottom, else slid to fit; else the same to its
		   left. The trigger takes none of the height from it here. */
		.popover-box[data-placement='right'] {
			margin-block-start: 0;
			margin-inline: var(--sf-spacing-2xs);
			max-block-size: min(var(--popover-max-height), 100dvh);
			position-area: right span-bottom;
			position-try-fallbacks:
				flip-block,
				right span-all,
				flip-inline,
				flip-block flip-inline,
				left span-all;
		}
	}

	/* The box is a column that clips (the browser's own popover style would scroll it), and its
	   scroll area shrinks to the box's limit and scrolls. The area spans the box's padding (the
	   box's own, which isn't inherited by itself), so what's at the edge keeps its room (a focus
	   ring) and the fade reaches the edge. Only its display waits for it to open, as the browser
	   hides it closed: the rest stays as it closes, so it keeps its layout while the theme fades it
	   out. */
	.popover-box {
		flex-direction: column;
		overflow: clip;
	}
	.popover-box:popover-open {
		display: flex;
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
