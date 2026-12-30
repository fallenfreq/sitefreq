<template>
	<!-- It comes and goes as the theme draws it, with the toolbar, and as it moves to another block. -->
	<Transition enter-from-class="sf-is-entering" leave-active-class="sf-is-leaving">
		<div
			v-if="shownPos !== null && pixelPos"
			ref="handle"
			class="floating-drag-handle-wrapper sf sf-icon sf-drag-handle sf-depth-2 sf-size-2xs sf-is-overlay sf-on-hover"
			:class="{
				'sf-on-dragging': isDragging,
				'sf-is-contained': isOverToolbar,
				'sf-is-entering': moving === 'entering',
				'sf-is-leaving': moving === 'leaving',
			}"
			contenteditable="false"
			draggable="true"
			:style="{ top: `${pixelPos.top}px`, left: `${pixelPos.left}px` }"
			@pointerenter="comeBack"
			@mousedown="onMousedown"
			@dragstart="onDragstart"
			@dragend="onDragend"
		>
			<SfIcon name="drag-handle" />
		</div>
	</Transition>
</template>

<script setup lang="ts">
import SfIcon from '#/components/ui/SfIcon.vue'
import { useHandleHover } from '#/composables/editor/useHandleHover'
import { useToolbarRect } from '#/composables/editor/useToolbarRect'
import {
	clearPendingDrag,
	findNodeDOM,
	setPendingDrag,
	type DragHandleOptions,
} from '#/editor/extensions/dragHandle'
import { useDragHandleStore } from '#/stores/dragHandleStore'
import { getExtensionOptions } from '#/utils/editor/editorUtils'
import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model'
import type { Editor } from '@tiptap/vue-3'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'

const props = defineProps<{ editor: Editor }>()
const store = useDragHandleStore()
const toolbarRect = useToolbarRect(props.editor)
useHandleHover(props.editor)

const HANDLE_GAP = 10

const isDragging = computed(() => store.isDragging)
const handle = useTemplateRef<HTMLElement>('handle')

// The block the handle is drawn for. When the block it's for changes, it goes where it is and comes
// where it's for: it wears sf-is-leaving, the theme fades it out, and once what the theme drew has
// ended (no fixed time) it moves and wears sf-is-entering for the theme to fade it in. With no
// motion it jumps. Heading back to it, or pressing it, as it goes brings it back.
const shownPos = ref<number | null>(store.currentTargetPos)
const moving = ref<'leaving' | 'entering' | null>(null)
// Counts the moves, so one ended doesn't end the next.
let turn = 0
let frame = 0

const arrive = (pos: number | null) => {
	cancelAnimationFrame(frame)
	turn++
	shownPos.value = pos
	moving.value = null
}

watch(
	() => store.currentTargetPos,
	async (pos) => {
		// It moves with a block as it's dragged and dropped (dragged lasts until the drag ends).
		if (dragged || shownPos.value === null || pos === null || !handle.value) return arrive(pos)
		if (pos === shownPos.value) {
			if (moving.value === 'leaving') arrive(pos)
			return
		}
		if (moving.value === 'leaving') return
		const ended = ++turn
		cancelAnimationFrame(frame)
		moving.value = 'leaving'
		await nextTick()
		const animations = handle.value?.getAnimations() ?? []
		await Promise.allSettled(animations.map(({ finished }) => finished))
		if (turn !== ended) return
		shownPos.value = store.currentTargetPos
		// Drawn once wearing it, then without it, so the theme's fade in runs: two frames, as Vue's own
		// transitions wait.
		moving.value = 'entering'
		frame = requestAnimationFrame(() => {
			frame = requestAnimationFrame(() => {
				if (turn === ended) moving.value = null
			})
		})
	},
)

const comeBack = () => {
	if (moving.value === 'leaving') store.setHoverNodePos(shownPos.value)
}

// Over the toolbar's slot when it's the selected block's.
const isOverToolbar = computed(
	() => shownPos.value !== null && shownPos.value === store.selectionNodePos,
)

// Reading toolbarRect at the top registers the dep so this computed re-evaluates
// whenever the composable updates (on transaction/scroll/resize, plus the toolbar's
// own MutationObserver-tracked second-pass settle).  The not-over-toolbar branch
// then re-reads the nodeDOM rect on those same events without its own listeners.
const pixelPos = computed<{ top: number; left: number } | null>(() => {
	const pos = shownPos.value
	if (pos === null) return null
	const toolbar = toolbarRect.value

	// Over the toolbar, it fills the slot kept for it, inside whatever edge the theme gives the
	// toolbar; the slot moves with the toolbar, so its rect is read on the toolbar's updates.
	if (isOverToolbar.value) {
		if (!toolbar || (toolbar.width === 0 && toolbar.height === 0)) return null
		const slot = document.querySelector('.floating-toolbar:not(.sf-is-leaving) .toolbar-slot')
		if (!slot) return null
		const { top, left } = slot.getBoundingClientRect()
		return { top, left }
	}

	// Not an element when the page has changed under it (its block gone as it fades out).
	const dom = findNodeDOM(props.editor.view, pos)
	if (!dom) return null
	const rect = dom.getBoundingClientRect()
	if (rect.width === 0 && rect.height === 0) return null
	return { top: rect.top - HANDLE_GAP, left: rect.left }
})

// The block dragged, and the page as the drag began.
let dragged: { pos: number; doc: PMNode } | null = null

const onMousedown = () => {
	const view = props.editor.view
	if (view.composing) return
	// Keep the editor focused without calling event.preventDefault() — that
	// would block dragstart from firing.  view.focus() is a no-op when already focused.
	view.focus()
}

const onDragstart = (event: DragEvent) => {
	const view = props.editor.view
	if (view.composing) return
	// The block it's drawn for.
	const pos = shownPos.value
	if (pos === null) return

	const node = view.state.doc.nodeAt(pos)
	if (!node) return

	const nodeDOM = findNodeDOM(view, pos)
	if (nodeDOM && event.dataTransfer) {
		event.dataTransfer.effectAllowed = 'move'
		event.dataTransfer.setDragImage(nodeDOM, 0, 0)
	}

	// Lock the target so hover changes during the drag don't move the handle.
	// PM selection is intentionally NOT mutated — toolbar items stay stable.
	store.setFrozenTargetPos(pos)
	// The pointer isn't followed during a drag, so the block it was over isn't known after it:
	// the handle is then the selected block's, the one dropped (or dragged, if nothing moved).
	store.setHoverNodePos(null)
	dragged = { pos, doc: view.state.doc }
	store.setIsDragging(true)

	// Multi-drag takes precedence when the drag target is part of an active
	// multi-selection.  buildMultiDragSlice caches positions in its plugin and
	// returns a custom slice; its handleDrop (registered before single-drag's)
	// will fire on drop.  We deliberately don't call setPendingDrag in that
	// case so the single-drag branch in dragHandle.ts's handleDrop never fires.
	const opts = getExtensionOptions<DragHandleOptions>(props.editor, 'dragHandle')
	const custom = opts?.buildDragSlice?.(view, pos, event)
	if (custom) {
		view.dragging = custom
	} else {
		setPendingDrag(pos)
		view.dragging = {
			slice: new Slice(Fragment.from(node), 0, 0),
			move: !event.altKey,
		}
	}
}

const onDragend = () => {
	store.setIsDragging(false)
	store.setFrozenTargetPos(null)
	clearPendingDrag()
	// Clear drag state in case the drop landed outside the editor, where
	// ProseMirror's own dragend listener won't fire.
	// eslint-disable-next-line vue/no-mutating-props
	props.editor.view.dragging = null
	// A drag that moved nothing selects the block dragged, as a drop selects the block dropped.
	const view = props.editor.view
	if (dragged && view.state.doc === dragged.doc)
		props.editor.commands.setNodeSelection(dragged.pos)
	dragged = null
	// Browser DnD causes the editor to lose focus during the drag.  Without this,
	// the mousemove guard (!view.hasFocus()) blocks hover updates until the user
	// clicks, making the handle appear broken after every drop.  Given focus, WebKit
	// scrolls to the browser's selection (preventScroll or not), which a drop leaves
	// where the block was, and which can be off the screen: it's put first where the
	// editor's is, on the block dropped or dragged.
	const { node, offset } = view.domAtPos(view.state.selection.from)
	document.getSelection()?.collapse(node, offset)
	view.focus()
}
</script>

<style scoped>
@layer ui {
	.floating-drag-handle-wrapper {
		position: fixed;
		z-index: var(--z-toolbar);
		width: var(--toolbar-height);
		height: var(--toolbar-height);
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: grab;
		user-select: none;
		box-sizing: border-box;
		transform: translateY(-100%);
	}

	.floating-drag-handle-wrapper.sf-on-dragging {
		cursor: grabbing;
	}

	.floating-drag-handle-wrapper.sf-is-contained {
		transform: none;
	}
}
</style>
