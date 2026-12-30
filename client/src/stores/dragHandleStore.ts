import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

// How long the handle stays once the pointer has left its block, so the pointer can reach it: it
// sits outside the block. Behaviour, so the component's: its fading out is the theme's (T-327
// replaces the fixed wait).
const HOVER_GRACE_MS = 2000

export const useDragHandleStore = defineStore('dragHandle', () => {
	const activeDepth = ref(1)
	const selectionNodePos = ref<number | null>(null)
	const hoverNodePos = ref<number | null>(null)
	const isDragging = ref(false)
	// Locked at dragstart so the handle keeps targeting the same node even if
	// hoverNodePos changes mid-drag.  currentTargetPos returns this while
	// isDragging is true.
	const frozenTargetPos = ref<number | null>(null)
	let graceTimer: ReturnType<typeof setTimeout> | null = null

	// The node the unified drag handle is currently targeting.  Defaults to the
	// hovered node when one is set; otherwise the selection-driven active node.
	// Locked to frozenTargetPos for the duration of a drag.
	const currentTargetPos = computed<number | null>(() =>
		isDragging.value ? frozenTargetPos.value : (hoverNodePos.value ?? selectionNodePos.value),
	)

	const cancelHoverGrace = () => {
		if (graceTimer) {
			clearTimeout(graceTimer)
			graceTimer = null
		}
	}

	const startHoverGrace = () => {
		if (graceTimer || hoverNodePos.value === null) return
		graceTimer = setTimeout(() => {
			hoverNodePos.value = null
			graceTimer = null
		}, HOVER_GRACE_MS)
	}

	const setActiveDepth = (depth: number) => {
		activeDepth.value = depth
	}

	const setSelectionNodePos = (pos: number | null) => {
		selectionNodePos.value = pos
	}

	const setHoverNodePos = (pos: number | null) => {
		hoverNodePos.value = pos
		cancelHoverGrace()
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
		cancelHoverGrace,
		startHoverGrace,
	}
})
