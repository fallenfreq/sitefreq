import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** Gives the page an element's height while it's shown, as a CSS variable (`name`), for what keeps
 * clear of it, and in `height`, 0 once it's gone. It's there as the element shows, not a frame later. */
export function useHeightVariable(
	name: `--${string}`,
	element: Readonly<Ref<HTMLElement | null>>,
	height = ref(0),
): void {
	const page = document.documentElement.style
	const give = (px: number) => {
		height.value = px
		page.setProperty(name, `${px}px`)
	}
	const sizes = new ResizeObserver(([entry]) => {
		const [box] = entry?.borderBoxSize ?? []
		if (box) give(box.blockSize)
	})
	onMounted(() => {
		if (!element.value) return
		give(element.value.getBoundingClientRect().height)
		sizes.observe(element.value)
	})
	onBeforeUnmount(() => {
		sizes.disconnect()
		height.value = 0
		page.removeProperty(name)
	})
}
