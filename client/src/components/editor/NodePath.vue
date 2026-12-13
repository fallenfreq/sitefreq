<template>
	<div
		ref="nodePathEl"
		class="node-path sl-cluster sl-scroll-x sf-gap-2xs"
		:class="{ 'sf-is-overflow-left': isOverflowLeft, 'sf-is-overflow-right': isOverflowRight }"
		:style="{ visibility: editorStore.isCodeView ? 'hidden' : undefined }"
	>
		<!-- The code view hides the page, so the path hides too, keeping its row's height: the
		     page doesn't move as the code view opens and closes. -->
		<template v-for="(segment, i) in path" :key="segment.depth">
			<span v-if="i > 0" class="path-sep sf-icon sf-loudness-1" aria-hidden="true">›</span>
			<SfButton
				class="sf-single-line sf-is-contained"
				:loudness="1"
				size="xs"
				:current="segment.depth === effectiveActiveDepth"
				:disabled="segment.depth === 0"
				:variant="segment.warningVariant"
				@mousedown.prevent
				@click="handleDepthClick(segment)"
			>
				{{ segment.name }}
			</SfButton>
		</template>
	</div>
</template>

<script setup lang="ts">
import SfButton from '#/components/ui/SfButton.vue'
import { useScrollOverflow } from '#/composables/useScrollOverflow'
import { warningsOn, warningVariantOf } from '#/editor/extensions/pageWarnings'
import { useDragHandleStore } from '#/stores/dragHandleStore'
import { useEditorStore } from '#/stores/editorStore'
import { getBlockName } from '#/utils/editor/nodeRegistry'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import type { Editor } from '@tiptap/vue-3'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<{ editor: Editor }>()
const dragHandleStore = useDragHandleStore()
const editorStore = useEditorStore()

const tick = ref(0)
const nodePathEl = ref<HTMLElement | null>(null)
const { left: isOverflowLeft, right: isOverflowRight } = useScrollOverflow(nodePathEl, tick)

interface PathSegment {
	name: string
	depth: number
	start: number // $pos.start(depth); -1 for leaf nodes
	warningVariant: ReturnType<typeof warningVariantOf> // its warnings' colour, as its block's line
}

const path = computed((): PathSegment[] => {
	void tick.value
	const { state } = props.editor
	const { selection } = state

	// For a non-leaf NodeSelection the anchor resolves *before* the node (at the
	// parent's depth).  Resolve one step inside instead so the node appears
	// naturally in the ancestry chain without special-casing the loop.
	const pathPos =
		selection instanceof NodeSelection && !selection.node.isLeaf
			? selection.from + 1
			: selection.anchor

	const $pos = state.doc.resolve(pathPos)
	const segments: PathSegment[] = []

	for (let depth = 0; depth <= $pos.depth; depth++) {
		segments.push({
			name: getBlockName(props.editor, $pos.node(depth).type.name),
			depth,
			start: $pos.start(depth),
			warningVariant:
				depth > 0 ? warningVariantOf(warningsOn(state, $pos.before(depth))) : undefined,
		})
	}

	// Leaf atoms (Image, HR, …) have no content positions.
	// Append them at parentDepth + 1 so they appear in the path.
	if (selection instanceof NodeSelection && selection.node.isLeaf) {
		segments.push({
			name: getBlockName(props.editor, selection.node.type.name),
			depth: $pos.depth + 1,
			start: -1,
			warningVariant: warningVariantOf(warningsOn(state, selection.from)),
		})
	}

	return segments
})

// Clamp to the deepest segment that actually exists so the highlight always
// lands on something visible, even when activeDepth exceeds the current path.
const effectiveActiveDepth = computed(() => {
	const maxDepth = path.value.at(-1)?.depth ?? 0
	return Math.min(dragHandleStore.activeDepth, maxDepth)
})

// The breadcrumb worked on, by the path's names and the depth picked: it changes only when either
// does, not on every keystroke.
const currentCrumb = computed(
	() => `${path.value.map((segment) => segment.name).join('›')}:${effectiveActiveDepth.value}`,
)
// It stays whole in view. Only the row scrolls: the bar is always on screen, so the page has
// nothing to move (measured in Chrome and WebKit).
watch(
	currentCrumb,
	() =>
		nodePathEl.value
			?.querySelector('.sf-on-current')
			?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
	{ flush: 'post' },
)

const handleDepthClick = (segment: PathSegment) => {
	if (segment.depth === 0) return
	dragHandleStore.setActiveDepth(segment.depth)

	const { state } = props.editor
	const { selection } = state

	// A non-leaf NodeSelection only resolves as deep as the selected node.
	// Resolve one step inside so selDepth reflects the node's actual depth.
	const pathPos =
		selection instanceof NodeSelection && !selection.node.isLeaf
			? selection.from + 1
			: selection.anchor
	const selDepth = state.doc.resolve(pathPos).depth

	if (segment.start >= 0 && selDepth < segment.depth) {
		// Cursor is shallower than target — move it inside the node.
		props.editor.view.dispatch(
			state.tr.setSelection(TextSelection.near(state.doc.resolve(segment.start))),
		)
	} else {
		// Keep cursor in place; tag so the drag handle recomputes with new activeDepth.
		props.editor.view.dispatch(state.tr.setMeta('refreshDragHandle', true))
	}
}

const onTransaction = () => {
	tick.value++
}

onMounted(() => {
	props.editor.on('transaction', onTransaction)
})

onUnmounted(() => {
	props.editor.off('transaction', onTransaction)
})
</script>

<style>
@layer ui {
	.path-sep {
		user-select: none;
	}
}
</style>
