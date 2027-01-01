import { at, type Axis, type Lines, type TableAt } from '#/tableLines/table'
import { getOverflowAncestors } from '@floating-ui/dom'
import type { EditorView } from '@tiptap/pm/view'

/** A part of the screen. */
export interface Area {
	left: number
	top: number
	right: number
	bottom: number
}

/** Where a table is on the screen. */
export interface TablePlace {
	box: Area
	/** The part of it to be seen. */
	seen: Area
	/** The part of the screen it can show in: in every box that scrolls or cuts it off. */
	area: Area
	/** The whole screen, under a bar at its top. */
	screen: Area
	/** Where each row's top and each column's left is, and the last one's end. */
	edges: Readonly<Record<Axis, readonly number[]>>
}

/** The browser places things at parts of a pixel, so edges less than this apart are the same. */
export const SAME = 1

const overlap = (one: Area, other: Area): Area => ({
	left: Math.max(one.left, other.left),
	top: Math.max(one.top, other.top),
	right: Math.min(one.right, other.right),
	bottom: Math.min(one.bottom, other.bottom),
})

export const isEmpty = ({ left, top, right, bottom }: Area) => right <= left || bottom <= top

/** The boxes an element is in that scroll or cut it off, the nearest first. */
export const boxesRound = (element: Element) =>
	getOverflowAncestors(element).filter((ancestor) => ancestor instanceof Element)

export const tableElement = (view: EditorView, table: TableAt) => {
	const dom = view.nodeDOM(table.pos)
	return dom instanceof HTMLTableElement ? dom : null
}

export const measure = (view: EditorView, table: TableAt, topInset: number): TablePlace | null => {
	const element = tableElement(view, table)
	if (!element) return null
	const box = element.getBoundingClientRect()
	const screen = {
		left: 0,
		top: topInset,
		right: document.documentElement.clientWidth,
		bottom: innerHeight,
	}
	const area = boxesRound(element).reduce<Area>(
		(part, round) => overlap(part, round.getBoundingClientRect()),
		screen,
	)
	// A column has no element of its own: its left is that of any cell that starts in it. One that none
	// starts in, as all its cells are merged with those before, has no width to be seen: it's where the
	// next one is.
	const { map, pos } = table
	const columns = [box.right]
	for (let column = map.width - 1; column >= 0; column--) {
		const starting = Array.from(
			{ length: map.height },
			(_, row) => row * map.width + column,
		).find((index) => column === 0 || at(map.map, index - 1) !== at(map.map, index))
		const dom = starting === undefined ? null : view.nodeDOM(pos + 1 + at(map.map, starting))
		columns.unshift(dom instanceof Element ? dom.getBoundingClientRect().left : at(columns, 0))
	}
	return {
		box,
		seen: overlap(box, area),
		area,
		screen,
		edges: {
			row: [...[...element.rows].map((row) => row.getBoundingClientRect().top), box.bottom],
			column: columns,
		},
	}
}

/** The part to be seen of a table's rows or columns from one edge to another. */
export const seenBetween = ({ seen, edges }: TablePlace, axis: Axis, [first, past]: Lines) => {
	const [from, to] = [at(edges[axis], first), at(edges[axis], past)]
	return overlap(
		seen,
		axis === 'row' ? { ...seen, top: from, bottom: to } : { ...seen, left: from, right: to },
	)
}

/** Which row or column a point on the screen is in, the nearest for one outside. */
export const lineAt = ({ edges }: TablePlace, axis: Axis, point: number) =>
	edges[axis].slice(1, -1).filter((edge) => point >= edge).length
