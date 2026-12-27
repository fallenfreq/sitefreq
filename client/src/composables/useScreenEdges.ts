import { onUnmounted, ref, watch, type Ref } from 'vue'

// Whether a box touches the screen's left and right edges, measured, for the context classes
// sf-is-edge-left / sf-is-edge-right (context-and-states.md, "Context classes"). For a box that
// reaches the edges only some of the time, such as one that bleeds only once its layout has
// stacked: nothing in CSS can tell the theme that, so code marks it while it's true.
export function useScreenEdges(elRef: Ref<HTMLElement | null>) {
	const left = ref(false)
	const right = ref(false)
	let ro: ResizeObserver | null = null

	const sync = () => {
		const el = elRef.value
		if (!el) return
		const box = el.getBoundingClientRect()
		// Within half a pixel: a box pulled out by fractional margins can land a hair inside.
		left.value = box.left <= 0.5
		right.value = box.right >= document.documentElement.clientWidth - 0.5
	}

	const unwatch = () => {
		ro?.disconnect()
		ro = null
		window.removeEventListener('resize', sync)
	}

	// Follows the box, not the component: one that appears later (after a list loads) is watched
	// from when it appears. Its size changes when it starts or stops reaching the edges; the
	// window's changes move it without resizing it at the page's width limit.
	watch(
		elRef,
		(el) => {
			unwatch()
			if (!el) {
				left.value = right.value = false
				return
			}
			ro = new ResizeObserver(sync)
			ro.observe(el)
			window.addEventListener('resize', sync, { passive: true })
			sync()
		},
		{ immediate: true, flush: 'post' },
	)

	onUnmounted(unwatch)

	return { left, right }
}
