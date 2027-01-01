// What can be done to a table's rows and columns: to one, or to several next to each other. Each is a
// new order of them (writeLines.ts), and leaves the cursor in them, or them selected.
import { TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state'
import { CellSelection } from '@tiptap/pm/tables'
import {
	cellAt,
	cellPos,
	count,
	headingsOf,
	howMany,
	lastAcross,
	tableAt,
	withMerged,
	type Axis,
	type Lines,
	type TableAt,
} from './table'
import { writeLines, type Line } from './writeLines'

const range = ([first, past]: Lines) =>
	Array.from({ length: past - first }, (_, index) => first + index)
const allOf = (table: TableAt, axis: Axis): Line[] =>
	range([0, count(table, axis)]).map((stays) => ({ stays }))
const putIn = (lines: Lines): Line[] => range(lines).map((line) => ({ putIn: line }))

/** Where a change leaves the person: the cursor in a cell, or these lines selected. */
type Then = { cursor: number; other?: number } | { selected: Lines }

const change = (
	tr: Transaction,
	table: TableAt,
	axis: Axis,
	order: readonly Line[],
	then: Then,
	headings = headingsOf(table),
) => {
	writeLines(tr, table, axis, order, { headings })
	const changed = tableAt(tr.doc, table.pos)
	if (!changed) throw new Error('The changed table is not where it was')
	if ('selected' in then) {
		const [first, past] = then.selected
		const last = cellPos(changed, axis, past - 1, lastAcross(changed, axis))
		tr.setSelection(CellSelection.create(tr.doc, cellPos(changed, axis, first, 0), last))
		return
	}
	const line = Math.min(then.cursor, count(changed, axis) - 1)
	const cell = cellPos(changed, axis, line, then.other ?? 0)
	tr.setSelection(TextSelection.near(tr.doc.resolve(cell + 1)))
}

/** Adds an empty one before row or column `index`; the cursor goes in it, at `other` across. */
export const addLine = (tr: Transaction, table: TableAt, axis: Axis, index: number, other = 0) =>
	change(tr, table, axis, allOf(table, axis).toSpliced(index, 0, 'new'), {
		cursor: index,
		other,
	})

/** Not every one: a table has at least one of each, and is deleted as any block is. */
export const canDelete = (table: TableAt, axis: Axis, [first, past]: Lines) =>
	past - first < count(table, axis)

export const deleteLines = (tr: Transaction, table: TableAt, axis: Axis, [first, past]: Lines) =>
	change(tr, table, axis, allOf(table, axis).toSpliced(first, past - first), { cursor: first })

/** Moves them, with what's merged to them, to one of the lines they can go to (`targetsFor`). */
export const moveLines = (
	tr: Transaction,
	table: TableAt,
	axis: Axis,
	lines: Lines,
	to: number,
) => {
	const [first, past] = withMerged(table, axis, lines)
	const start = to > past ? to - (past - first) : to
	const order = allOf(table, axis)
		.toSpliced(first, past - first)
		.toSpliced(start, 0, ...putIn([first, past]))
	// Several stay selected, to be moved again.
	const now = start + lines[0] - first
	const size = lines[1] - lines[0]
	change(
		tr,
		table,
		axis,
		order,
		howMany(table, axis, lines) > 1 ? { selected: [now, now + size] } : { cursor: now },
	)
}

/** A copy of them after them, with what's merged to them. */
export const duplicateLines = (tr: Transaction, table: TableAt, axis: Axis, lines: Lines) => {
	const merged = withMerged(table, axis, lines)
	const order = allOf(table, axis).toSpliced(merged[1], 0, ...putIn(merged))
	change(tr, table, axis, order, { cursor: merged[1] })
}

/** Makes the first row or column a heading, or an ordinary one again. */
export const toggleHeading = (tr: Transaction, table: TableAt, axis: Axis) => {
	const headings = headingsOf(table)
	change(
		tr,
		table,
		axis,
		allOf(table, axis),
		{ cursor: 0 },
		{ ...headings, [axis]: !headings[axis] },
	)
}

/** The merged cell the cursor is in, or that's selected on its own. */
export const mergedCell = ({ doc, selection }: EditorState) => {
	if (selection instanceof CellSelection && selection.$anchorCell.pos !== selection.$headCell.pos)
		return null
	const cell = cellAt(doc, selection.from + (selection instanceof CellSelection ? 1 : 0))
	if (!cell) return null
	const pos = cellPos(cell.table, 'row', cell.row[0], cell.column[0])
	const { top, bottom, left, right } = cell.table.map.findCell(pos - cell.table.pos - 1)
	return bottom - top > 1 || right - left > 1 ? { table: cell.table, pos } : null
}

/** Makes a merged cell separate ones again. What's in it stays in the first; the rest are new. */
export const splitCell = (tr: Transaction, { table, pos }: { table: TableAt; pos: number }) =>
	writeLines(tr, table, 'row', allOf(table, 'row'), { split: pos - table.pos - 1 })
