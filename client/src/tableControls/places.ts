// Where each control goes, from where its table is on the screen.
import {
	at,
	targetsFor,
	withMerged,
	type Axis,
	type CellAt,
	type Lines,
	type TableAt,
} from '#/tableLines/table'
import { isEmpty, SAME, seenBetween, type Area, type TablePlace } from './measure'

// A handle lies on the line that's drawn round a picked block, which is over the block's edge, more of
// it outside; and on the screen, with its own room.
const ON_LINE = 1
const ROOM = 4

/** A cell's row or column handle: as long as the part of it to be seen, or null with none. */
export const handlePlace = (place: TablePlace, cell: CellAt, axis: Axis): Area | null => {
	const row = seenBetween(place, 'row', cell.row)
	const column = seenBetween(place, 'column', cell.column)
	if (isEmpty(row) || isEmpty(column)) return null
	const left = Math.max(row.left - ON_LINE, place.screen.left + ROOM)
	const top = Math.max(column.top - ON_LINE, place.screen.top + ROOM)
	return axis === 'row' ? { ...row, left, right: left } : { ...column, top, bottom: top }
}

// Half of a +, which is whole on the screen.
const HALF = 14
const within = (point: number, start: number, end: number) =>
	Math.max(start + HALF, Math.min(point, end - HALF))

/** The middle of the + that adds a row or column, which is the middle of the table's own edge; or null
 * with that not seen. */
export const adderPlace = ({ box, seen, screen }: TablePlace, axis: Axis) => {
	const isEdgeSeen =
		axis === 'row' ? seen.bottom > box.bottom - SAME : seen.right > box.right - SAME
	if (isEmpty(seen) || !isEdgeSeen) return null
	const [left, top] =
		axis === 'row'
			? [(seen.left + seen.right) / 2, seen.bottom]
			: [seen.right, (seen.top + seen.bottom) / 2]
	return {
		left: within(left, screen.left, screen.right),
		top: within(top, screen.top, screen.bottom),
	}
}

/** The line before row or column `index`, across what's seen of the table. */
export const edgePlace = ({ seen, edges }: TablePlace, axis: Axis, index: number): Area => {
	const edge = at(edges[axis], index)
	return axis === 'row'
		? { ...seen, top: edge, bottom: edge }
		: { ...seen, left: edge, right: edge }
}

/** The line rows or columns dragged to a point go to, the nearest they can; null for where they are. */
export const dropAt = (
	{ edges }: TablePlace,
	table: TableAt,
	axis: Axis,
	lines: Lines,
	point: number,
): number | null => {
	const targets = targetsFor(table, axis, lines)
	const away = (line: number) => Math.abs(at(edges[axis], line) - point)
	const nearest = [...withMerged(table, axis, lines), ...targets].reduce((best, line) =>
		away(line) < away(best) ? line : best,
	)
	return targets.includes(nearest) ? nearest : null
}
