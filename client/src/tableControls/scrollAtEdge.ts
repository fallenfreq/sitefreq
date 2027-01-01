import type { Axis } from '#/tableLines/table'
import { boxesRound, SAME, type TablePlace } from './measure'

// How near an edge a held pointer starts it, and how far it goes at most in a frame.
const NEAR = 40
const FASTEST = 16

const canScroll = (box: Element, axis: Axis, by: number) => {
	const style = getComputedStyle(box)
	const [at, size, length, overflow] =
		axis === 'row'
			? [box.scrollTop, box.clientHeight, box.scrollHeight, style.overflowY]
			: [box.scrollLeft, box.clientWidth, box.scrollWidth, style.overflowX]
	const isPage = box === document.scrollingElement
	if (!isPage && overflow !== 'auto' && overflow !== 'scroll') return false
	return by < 0 ? at > 0 : at + size < length - SAME
}

/**
 * Scrolls for a drag held near an edge of what can be seen of a table, or past it, where there's more of
 * the table that way: the nearest box that can, else the page. Call it every frame.
 */
export const scrollAtEdge = (
	element: Element,
	{ area, box }: TablePlace,
	axis: Axis,
	point: number,
) => {
	const [start, end, from, to] =
		axis === 'row'
			? [area.top, area.bottom, box.top, box.bottom]
			: [area.left, area.right, box.left, box.right]
	const back = start + NEAR - point
	const on = point - (end - NEAR)
	const wanted = back > 0 && from < start ? -back : on > 0 && to > end ? on : 0
	if (!wanted) return
	const by = Math.sign(wanted) * Math.min(FASTEST, Math.ceil((Math.abs(wanted) / NEAR) * FASTEST))
	const scrolling = [...boxesRound(element), document.scrollingElement].find(
		(round) => round && canScroll(round, axis, by),
	)
	scrolling?.scrollBy({ [axis === 'row' ? 'top' : 'left']: by, behavior: 'instant' })
}
