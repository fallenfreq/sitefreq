<template>
	<!-- The browser's modal dialog: the page behind can't be reached, and focus stays inside. The
	     dialog itself is the full-screen backdrop; what's in it goes on top. -->
	<dialog
		ref="dialog"
		class="modal-screen sf-scrim"
		@cancel.self.prevent="emit('close')"
		@close.self="onClose"
	>
		<!-- The page outside is shut off from screen readers while this is open. -->
		<SfAnnouncer />
		<slot />
	</dialog>
</template>

<script lang="ts">
// What takes Esc in each one open, the last on top: a question can open over code in full screen.
const takesEscape: (() => void)[] = []

// One Esc closes one thing: a menu open in the one on top, else that one, and never what's behind.
// Left to the browser, Safari closes a dialog and an open popover together, such as the panel the
// dialog is in. Taken before anything else hears it, as the focus may be on nothing in the dialog.
const onKeydown = (event: KeyboardEvent) => {
	// 229 is a key an input method took, as to cancel what it's converting.
	if (event.key !== 'Escape' || event.keyCode === 229) return
	event.preventDefault()
	event.stopPropagation()
	takesEscape.at(-1)?.()
}
const addToTop = (takes: () => void) => {
	if (!takesEscape.length) document.addEventListener('keydown', onKeydown, true)
	takesEscape.push(takes)
}
const takeAway = (takes: () => void) => {
	const at = takesEscape.indexOf(takes)
	if (at === -1) return
	takesEscape.splice(at, 1)
	if (!takesEscape.length) document.removeEventListener('keydown', onKeydown, true)
}
</script>

<script setup lang="ts">
import SfAnnouncer from '#/components/ui/SfAnnouncer.vue'
import { onUnmounted, useTemplateRef, watch } from 'vue'

// `open` is its owner's: asked to close (Esc, a phone's back gesture), it says so, and the owner does.
const { open } = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const dialog = useTemplateRef('dialog')

const onEscape = () => {
	const menu = dialog.value?.querySelector<HTMLElement>('[popover="auto"]:popover-open')
	if (menu) menu.hidePopover()
	else emit('close')
}

// After what's in it renders, so autofocus finds its element.
watch(
	() => open,
	(isOpen) => {
		const el = dialog.value
		if (isOpen && !el?.open) el?.showModal()
		if (!isOpen && el?.open) el.close()
		if (isOpen) addToTop(onEscape)
		else takeAway(onEscape)
	},
	{ flush: 'post' },
)
onUnmounted(() => takeAway(onEscape))

// The browser says a dialog closed a moment after it does; by then its owner may have opened it
// again, and that close belongs to the time before.
const onClose = () => {
	if (!dialog.value?.open) emit('close')
}
</script>

<style scoped>
@layer ui {
	/* Fills the screen above everything; sf-scrim draws it. The browser's own dialog box
	   styles are cleared, and its own backdrop is left clear so only sf-scrim shows. */
	.modal-screen {
		inline-size: 100%;
		block-size: 100%;
		max-inline-size: none;
		max-block-size: none;
		margin: 0;
		padding: 0;
		border: 0;
		color: inherit;
	}
	.modal-screen::backdrop {
		background: none;
	}
}
</style>
