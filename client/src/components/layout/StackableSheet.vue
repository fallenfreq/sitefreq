<template>
	<!-- In the page's body: what it's written in can be a container, which holds what's fixed in it in
	     browsers near our floor. Once mounted, as a page drawn ahead of time has no sheet open. -->
	<Teleport v-if="isMounted" to="body">
		<Transition appear name="slide">
			<div
				v-if="open"
				ref="sheetEl"
				class="sheet sl-inset sf-depth-3 sf-size-lg"
				role="dialog"
				aria-modal="false"
				:aria-labelledby="label ? titleId : undefined"
				tabindex="-1"
				v-bind="$attrs"
				:class="
					isBelowThreshold
						? ['sheet--mobile', 'sf-is-edge-bottom']
						: [
								'sheet--desktop',
								'sf-is-edge-top',
								'sf-is-edge-right',
								'sf-is-edge-bottom',
							]
				"
				@keydown.esc="close"
			>
				<!-- Top row stays put while the body scrolls, so the close control never
				     scrolls away or covers content. -->
				<div class="sheet-bar sl-cluster sl-align-x-end sf-gap-sm">
					<p v-if="label" :id="titleId" class="sheet-title sf-text-sm sf-loudness-1">
						{{ label }}
					</p>
					<SfIconButton
						icon="x"
						tooltip="Close"
						class="sf-is-contained"
						:loudness="1"
						@click="close"
					/>
				</div>

				<!-- The sheet is an inset whose margin is its padding. The body spans its edges and
				     carries the line on, so what it shows sits on the sheet's line and a page's blocks
				     can bleed to the sheet's edges. -->
				<div class="sheet-body sl-bleed sl-inset sl-scroll-y">
					<slot />
				</div>
			</div>
		</Transition>
	</Teleport>
</template>

<script lang="ts">
/**
 * A panel that slides in over the page: up from the bottom on a narrow screen, in from the right
 * on a wide one, with a close button at its top. The page behind it stays usable. The page using
 * it decides when it shows (`open`) and closes it on `close`, which Escape on the sheet sends too.
 */
export default {}
</script>

<script setup lang="ts">
import SfIconButton from '#/components/ui/SfIconButton.vue'
import { useCollapseBreakpoint } from '#/composables/useCollapseBreakpoint'
import { nextTick, onMounted, ref, useId, watch } from 'vue'
const { isBelowThreshold } = useCollapseBreakpoint('md')

defineOptions({ inheritAttrs: false })

const props = defineProps<{
	/** Its height on a narrow screen, as a CSS length (`85%`). */
	mobileHeight: string
	/** Its width on a wide screen, as a CSS length (`50%`). */
	desktopWidth: string
	/** Whether it shows. */
	open: boolean
	/**
	 * The sheet's name, e.g. the title of what it shows: a small line in the top row, and what
	 * screen readers announce.
	 */
	label?: string | undefined
}>()

defineSlots<{
	/** What it shows, scrolling inside it. */
	default?(): unknown
}>()

const emit = defineEmits<{
	/** Asks the page to close it: its close button, or Escape. */
	close: []
}>()

const titleId = useId()

const close = () => {
	// Already closing (double click, or close then Escape during the slide-out).
	if (!props.open) return
	emit('close')
}

// Focus moves into the sheet when it opens and back to where it came from when it
// closes — but only if it's still in the sheet, so it never pulls focus from elsewhere.
// No focus trap: the sheet doesn't block the page behind it. Escape (on the sheet)
// closes it.
const sheetEl = ref<HTMLElement | null>(null)
let returnFocusTo: HTMLElement | null = null

watch(
	() => props.open,
	async (open) => {
		if (open) {
			const active = document.activeElement
			returnFocusTo =
				active instanceof HTMLElement && active !== document.body ? active : null
			await nextTick()
			sheetEl.value?.focus()
			return
		}
		const focusInSheet = sheetEl.value?.contains(document.activeElement) ?? false
		if (focusInSheet && returnFocusTo?.isConnected) returnFocusTo.focus()
		returnFocusTo = null
	},
)

// Open from the start (e.g. a copied link): nothing to return to, just move focus in.
const isMounted = ref(false)
onMounted(async () => {
	isMounted.value = true
	await nextTick()
	if (props.open) sheetEl.value?.focus()
})
</script>

<style scoped>
@layer ui {
	/* The top row, then the body taking the rest of the height (it scrolls inside it). */
	.sheet {
		position: fixed;
		z-index: var(--z-panel);
		transition: transform 0.3s ease-in-out;
		grid-template-rows: auto minmax(0, 1fr);
	}

	/* The title takes the row's free space; with no title, sl-align-x-end still keeps the close
	   button at the row's end. */
	.sheet-title {
		flex: 1;
		min-width: 0;
	}

	/* Layout driven by isBelowThreshold (md collapse threshold from DB) — no hardcoded breakpoints */
	.sheet--mobile {
		bottom: 0;
		left: 0;
		right: 0;
		height: v-bind(mobileHeight);
	}
	.slide-enter-from:is(.sheet--mobile),
	.slide-leave-to:is(.sheet--mobile) {
		transform: translateY(100%);
	}

	.sheet--desktop {
		top: 0;
		right: 0;
		bottom: 0;
		width: v-bind(desktopWidth);
	}
	.slide-enter-from:is(.sheet--desktop),
	.slide-leave-to:is(.sheet--desktop) {
		transform: translateX(100%);
	}
}
</style>
