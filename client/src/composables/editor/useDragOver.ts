import { onMounted, onUnmounted, readonly, ref, type Ref } from 'vue'

/** Whether something is being dragged over the window: part of the page, or a file or text from
 *  outside it, which has no start or end here. Not what the pointer moves without the browser's drag
 *  (a table's rows). It ends once the drop is done, as what steps aside for the drag would cover the
 *  place let go on. */
export function useDragOver(): Readonly<Ref<boolean>> {
	const isOver = ref(false)
	const over = () => {
		isOver.value = true
	}
	const end = () => {
		isOver.value = false
	}
	// What the drag is over. It enters the next before it leaves the last, so leaving the one it's over
	// is leaving the window. (Safari before 26.5 doesn't say what it goes to, `relatedTarget`.)
	let current: EventTarget | null = null
	const enter = (event: DragEvent) => {
		current = event.target
	}
	const leave = (event: DragEvent) => {
		if (event.target === current) end()
	}
	onMounted(() => {
		window.addEventListener('dragenter', enter)
		window.addEventListener('dragover', over)
		window.addEventListener('dragleave', leave)
		window.addEventListener('drop', end)
		window.addEventListener('dragend', end)
	})
	onUnmounted(() => {
		window.removeEventListener('dragenter', enter)
		window.removeEventListener('dragover', over)
		window.removeEventListener('dragleave', leave)
		window.removeEventListener('drop', end)
		window.removeEventListener('dragend', end)
	})
	return readonly(isOver)
}
