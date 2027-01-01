<template>
	<!-- It comes and goes as the theme draws it. -->
	<Transition enter-from-class="sf-is-entering" leave-active-class="sf-is-leaving">
		<div
			v-if="visibleItems.length"
			ref="toolbarEl"
			class="floating-toolbar sf-depth-2 sf-size-2xs sf-is-overlay sf-flush"
			:style="{
				top: `calc(${position.top}px - ${outerHeight})`,
				left: `${position.left}px`,
				'max-width': `${position.maxWidth}px`,
			}"
		>
			<!-- Passive slot for the unified drag handle.  FloatingDragHandle (a separate
			     fixed-position instance) overlays this exactly when targeting the selected
			     node; the ghost SVG is always visible as a placeholder behind it. -->
			<div
				v-if="dragHandleStore.selectionNodePos !== null"
				class="toolbar-slot sf-is-contained sf-boundary-right"
				aria-hidden="true"
			>
				<SfIcon name="drag-handle" />
			</div>
			<OverflowRow class="toolbar-overflow" :refresh-key="toolbarRefreshKey">
				<component
					:is="item.component"
					v-for="item in visibleItems"
					:key="item.id"
					:editor="editor"
					:context="activeNodeContext"
				/>
			</OverflowRow>
		</div>
	</Transition>
</template>

<script setup lang="ts">
import SfIcon from '#/components/ui/SfIcon.vue'
import {
	isMovedAsBlock,
	resolveDragHandleTargetFromSelection,
	type DragHandleOptions,
} from '#/editor/extensions/dragHandle'
import {
	FloatingToolbarExtension,
	type FloatingToolbarOptions,
} from '#/editor/extensions/floatingToolbar/index'
import type { ToolbarItemContext } from '#/editor/extensions/floatingToolbar/types'
import { useDragHandleStore } from '#/stores/dragHandleStore'
import { useMultiSelectStore } from '#/stores/multiSelectStore'
import { getExtensionOptions } from '#/utils/editor/editorUtils'
import type { Editor } from '@tiptap/vue-3'
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import OverflowRow from './OverflowRow.vue'

const props = defineProps<{ editor: Editor }>()

const dragHandleStore = useDragHandleStore()
const multiSelectStore = useMultiSelectStore()
const position = ref({ top: 0, left: 0, maxWidth: 0 })
const toolbarEl = ref<HTMLElement | null>(null)
// Its height with whatever edge the theme draws round it, measured, so its bottom sits at
// `position.top` with any edge; its height until it's first measured.
const outerHeight = ref('var(--toolbar-height)')

const TOOLBAR_SPACING = 10
const VIEWPORT_PADDING = 8

const tick = ref(0)

// Defers to the drag-handle extension's resolver so the toolbar and the drag
// handle always agree on which node is active for any given selection — same
// logic the hover plugin uses via posAtCoords.
const resolveActive = (): ToolbarItemContext => {
	const { state } = props.editor
	const options = getExtensionOptions<DragHandleOptions>(props.editor, 'dragHandle')
	if (!options) return { activeNode: state.doc, activeDepth: 0, nodePos: null }
	const target = resolveDragHandleTargetFromSelection(state, options)
	if (!target) return { activeNode: state.doc, activeDepth: 0, nodePos: null }
	return {
		activeNode: target.node,
		activeDepth: target.depth,
		nodePos: target.pos,
	}
}

const activeNodeContext = computed((): ToolbarItemContext => {
	void tick.value
	return resolveActive()
})

const toolbarRefreshKey = computed(
	() => `${visibleItems.value.map((item) => item.id).join('|')}:${tick.value}`,
)

const updatePosition = async () => {
	tick.value++

	const { nodePos, activeNode } = resolveActive()
	dragHandleStore.setSelectionNodePos(isMovedAsBlock(activeNode) ? nodePos : null)
	if (nodePos === null) return

	const domNode = props.editor.view.nodeDOM(nodePos) as HTMLElement | null
	if (!domNode) return

	const nodeRect = domNode.getBoundingClientRect()
	// Layout not yet committed (typical on initial mount before the editor's
	// DOM has its real size). Skip — we'll be called again on the next
	// transaction/scroll once the browser has finished layout, and the top offset
	// (bottom edge at `position.top`) keeps the toolbar off-screen at the default
	// {0,0} position in the meantime.
	if (nodeRect.width === 0 && nodeRect.height === 0) return

	// First pass: tentatively position at the node's left edge with maxWidth
	// allowing the toolbar to grow up to the full available viewport width.
	// The second pass below measures the actual rendered width and shifts the
	// toolbar left if it would overflow the right viewport edge.
	const preferredLeft = Math.max(nodeRect.left, VIEWPORT_PADDING)
	position.value = {
		top: nodeRect.top - TOOLBAR_SPACING,
		left: preferredLeft,
		maxWidth: window.innerWidth - 2 * VIEWPORT_PADDING,
	}

	await nextTick()
	if (!toolbarEl.value) return

	// Shift left to give the toolbar room to fit, clamped to VIEWPORT_PADDING.
	// If natural width still exceeds (innerWidth - 2 * VIEWPORT_PADDING), the
	// toolbar settles at left = VIEWPORT_PADDING and OverflowRow handles the
	// horizontal scroll inside.
	outerHeight.value = `${toolbarEl.value.offsetHeight}px`
	const width = toolbarEl.value.offsetWidth
	const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - width - VIEWPORT_PADDING)
	const left = Math.min(preferredLeft, maxLeft)
	position.value = {
		top: nodeRect.top - TOOLBAR_SPACING,
		left,
		maxWidth: window.innerWidth - left - VIEWPORT_PADDING,
	}
}

const items = computed(
	() =>
		getExtensionOptions<FloatingToolbarOptions>(props.editor, FloatingToolbarExtension.name)
			?.items ?? [],
)

const visibleItems = computed(() => {
	void tick.value
	const context = activeNodeContext.value
	if (multiSelectStore.positions.length > 0) {
		return items.value
			.filter((i) => i.id.startsWith('sel-'))
			.filter((i) => i.show(props.editor, context))
	}
	return items.value.filter((item) => item.show(props.editor, context))
})

onMounted(() => {
	props.editor.on('transaction', updatePosition)
	window.addEventListener('resize', updatePosition)
	window.addEventListener('scroll', updatePosition, { passive: true })
	updatePosition()
})

onUnmounted(() => {
	props.editor.off('transaction', updatePosition)
	window.removeEventListener('resize', updatePosition)
	window.removeEventListener('scroll', updatePosition)
	dragHandleStore.setSelectionNodePos(null)
})
</script>

<style>
@layer ui {
	.sel-count {
		padding: 0 4px;
		white-space: nowrap;
		align-self: center;
	}

	/* Room at the page's top for the toolbar; its extension puts the class on the editor. */
	.tiptap.has-floating-toolbar[contenteditable='true'] {
		padding-top: calc(var(--toolbar-height) + 20px);
	}

	.floating-toolbar {
		position: fixed;
		display: flex;
		align-items: stretch;
		/* Its full width wherever it's put, so the width updatePosition measures says how far
		   to move it left; fit-content shrank it into the room left of a block near the right
		   edge. max-width still caps it at the screen. */
		width: max-content;
		/* Bottom edge sits at the inline top; no transform, so panels anchored to its
		   buttons land where the buttons are. Its height is its inside, so whatever edge the
		   theme draws goes outside it and the drag handle's slot stays the handle's size. */
		box-sizing: content-box;
		height: var(--toolbar-height);
		z-index: var(--z-toolbar);
		overflow: hidden;
	}

	.toolbar-slot {
		width: var(--toolbar-height);
		flex-shrink: 0;
		align-self: stretch;
		display: flex;
		align-items: center;
		justify-content: center;
		color: transparent;
		pointer-events: none;
	}

	.toolbar-overflow {
		flex: 1;
		min-width: 0;
	}
}
</style>
