<template>
	<!-- In the top layer, so the messages show above everything without a z-index. -->
	<div
		ref="region"
		popover="manual"
		class="toast-region"
		aria-live="polite"
		@pointerenter="holdToasts('hover', true)"
		@pointerleave="holdToasts('hover', false)"
		@focusin="holdToasts('focus', true)"
		@focusout="onFocusOut"
	>
		<!-- Toasts come and go as the theme draws them. -->
		<TransitionGroup
			tag="div"
			class="sl-stack sf-gap-xs"
			enter-from-class="sf-is-entering"
			leave-active-class="sf-is-leaving"
			@after-leave="afterToastGone"
		>
			<div
				v-for="toast in toasts"
				:key="toast.id"
				class="toast sf-toast sf-depth-3 sf-is-overlay sf-loudness-2 sf-size-sm sl-split sl-align-y-center sf-gap-sm"
				:class="toast.variant && `sf-variant-${toast.variant}`"
				:role="toast.variant === 'danger' ? 'alert' : undefined"
			>
				<p class="toast-message">
					{{ toast.message }}
					<span
						v-if="toast.count > 1"
						class="sf-counter sf-single-line sf-size-2xs sf-loudness-1"
						>×{{ toast.count }}</span
					>
				</p>
				<div class="sl-cluster sf-gap-xs">
					<SfButton
						v-if="toast.action"
						class="sf-single-line"
						@click="toast.action.onClick()"
					>
						{{ toast.action.label }}
					</SfButton>
					<SfIconButton
						icon="x"
						tooltip="Dismiss"
						class="sf-is-contained"
						:loudness="1"
						@click="dismiss(toast.id)"
					/>
				</div>
			</div>
		</TransitionGroup>
	</div>
</template>

<script setup lang="ts">
import SfButton from '#/components/ui/SfButton.vue'
import SfIconButton from '#/components/ui/SfIconButton.vue'
import { logProblem } from '#/services/errors'
import { dismiss, holdToasts, toasts } from '#/services/toast'
import { onMounted, ref, watch } from 'vue'

// The one place toasts show; mounted once in App. notify() from services/toast adds them.
const region = ref<HTMLElement | null>(null)

// Showing again moves the region back to the top of the top layer, above any dialog
// opened since.
const bringToFront = () => {
	const el = region.value
	if (!el) return
	// Logged, never left to become a toast (start.ts), which would fail the same way, without end. A
	// popover throws in a page that has been left, whose code WebKit can still run.
	try {
		if (el.matches(':popover-open')) el.hidePopover()
		el.showPopover()
	} catch (error) {
		logProblem(error, "A toast couldn't be shown")
	}
}
onMounted(bringToFront)
// Counted by times shown, so a message shown again comes to the front as a new one does.
watch(
	() => toasts.reduce((shown, toast) => shown + toast.count, 0),
	(shown, previous) => {
		if (shown > previous) bringToFront()
	},
)

// A removed toast doesn't report focus or the pointer leaving, so check once it has gone.
const afterToastGone = () => {
	if (!toasts.length) holdToasts('hover', false)
	if (!region.value?.contains(document.activeElement)) holdToasts('focus', false)
}

const onFocusOut = (event: FocusEvent) => {
	if (!region.value?.contains(event.relatedTarget as Node | null)) holdToasts('focus', false)
}
</script>

<style scoped>
@layer ui {
	/* Bottom corner, off the screen edges by the page margin, above the bar of unpublished theme
	   changes while it's shown; clear of the browser's popover box styles. */
	.toast-region {
		inset: auto var(--sf-spacing_page)
			calc(var(--sf-spacing_page) + var(--theme-draft-bar-height, 0px)) auto;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		overflow: visible;
		inline-size: min(24rem, 100% - 2 * var(--sf-spacing_page));
	}

	/* Message takes the width, the buttons keep their own. */
	.toast {
		--sl-template: 1fr auto;
	}

	/* Messages may hold line breaks, and an address longer than the line. */
	.toast-message {
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
}
</style>
