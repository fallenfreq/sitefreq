import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const useDragHandleStore = defineStore('dragHandle', () => {
	const activeDepth = ref(1)
	const selectionNodePos = ref<number | null>(null)
	const hoverNodePos = ref<number | null>(null)
	const isDragging = ref(false)
	// Locked at dragstart so the handle keeps targeting the same node even if
	// hoverNodePos changes mid-drag.  currentTargetPos returns this while
	// isDragging is true.
	const frozenTargetPos = ref<number | null>(null)

	// The node the unified drag handle is currently targeting.  Defaults to the
	// hovered node when one is set; otherwise the selection-driven active node.
	// Locked to frozenTargetPos for the duration of a drag.
	const currentTargetPos = computed<number | null>(() =>
		isDragging.value ? frozenTargetPos.value : (hoverNodePos.value ?? selectionNodePos.value),
	)

	const setActiveDepth = (depth: number) => {
		activeDepth.value = depth
	}

	const setSelectionNodePos = (pos: number | null) => {
		selectionNodePos.value = pos
	}

	const setHoverNodePos = (pos: number | null) => {
		hoverNodePos.value = pos
	}

	const setIsDragging = (v: boolean) => {
		isDragging.value = v
	}

	const setFrozenTargetPos = (pos: number | null) => {
		frozenTargetPos.value = pos
	}

	return {
		activeDepth,
		selectionNodePos,
		hoverNodePos,
		isDragging,
		frozenTargetPos,
		currentTargetPos,
		setActiveDepth,
		setSelectionNodePos,
		setHoverNodePos,
		setIsDragging,
		setFrozenTargetPos,
	}
})
