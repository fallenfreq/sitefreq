import type { Node as PMNode } from '@tiptap/pm/model'
import type { EditorState } from '@tiptap/pm/state'
import { cellAround, CellSelection, columnIsHeader, rowIsHeader, TableMap } from '@tiptap/pm/tables'

export type Axis = 'row' | 'column'

/** Rows or columns next to each other: the first, and the one past the last. */
export type Lines = readonly [first: number, past: number]

/** Whether the first row, and the first column, is a heading. */
export type Headings = Readonly<Record<Axis, boolean>>

export interface TableAt {
	/** Before the table. */
	pos: number
	node: PMNode
	map: TableMap
}

/** What's at an index known to be in the list. */
export const at = <T>(list: readonly T[], index: number): T => {
	const item = list[index]
	if (item === undefined) throw new RangeError(`Nothing at ${index} of ${list.length}`)
	return item
}

const across = (axis: Axis): Axis => (axis === 'row' ? 'column' : 'row')

/** How many rows or columns it has. */
export const count = ({ map }: TableAt, axis: Axis) => (axis === 'row' ? map.height : map.width)

export const tableAt = (doc: PMNode, pos: number): TableAt | null => {
	const node = pos >= 0 && pos <= doc.content.size ? doc.nodeAt(pos) : null
	return node?.type.spec['tableRole'] === 'table' ? { pos, node, map: TableMap.get(node) } : null
}

/** Before the cell at a place along the axis and across it. */
export const cellPos = ({ pos, map }: TableAt, axis: Axis, index: number, other: number) =>
	pos + 1 + at(map.map, axis === 'row' ? index * map.width + other : other * map.width + index)

/**
 * A table's rows or columns as a person sees them. One that no cell starts in, as all of it is merged with
 * those before, has nothing of its own to see: it's part of the one before.
 */
export const linesIn = (table: TableAt, axis: Axis): Lines[] => {
	const { map } = table
	const starts = new Set(
		[...new Set(map.map)].map((cell) => {
			const { top, left } = map.findCell(cell)
			return axis === 'row' ? top : left
		}),
	)
	const inOrder = [...starts].sort((one, other) => one - other)
	return inOrder.map((first, index) => [first, inOrder[index + 1] ?? count(table, axis)])
}

/** The row or column, as a person sees them, that one of the table's is in. */
export const lineOf = (table: TableAt, axis: Axis, index: number): Lines => {
	const line = linesIn(table, axis).find(([, past]) => index < past)
	if (!line) throw new RangeError(`The table has no ${axis} ${index}`)
	return line
}

/** A table's cell, by the row and the column it starts in, each as a person sees it. */
export interface CellAt {
	table: TableAt
	row: Lines
	column: Lines
}
export const cellIn = (table: TableAt, row: number, column: number): CellAt => ({
	table,
	row: lineOf(table, 'row', row),
	column: lineOf(table, 'column', column),
})

/** The cell a position is in, of the innermost table. */
export const cellAt = (doc: PMNode, pos: number): CellAt | null => {
	const $cell = cellAround(doc.resolve(pos))
	const table = $cell && tableAt(doc, $cell.before(-1))
	if (!table) return null
	const { top, left } = table.map.findCell($cell.pos - table.pos - 1)
	return cellIn(table, top, left)
}

/** How many a person sees. */
export const howMany = (table: TableAt, axis: Axis, [first, past]: Lines) =>
	linesIn(table, axis).filter(([start]) => start >= first && start < past).length

/** What's done to a cell's row or column is done to all the selected ones, when it's one of them. */
export const withSelected = ({ selection }: EditorState, cell: CellAt, axis: Axis): Lines => {
	const { table } = cell
	const start = table.pos + 1
	if (selection instanceof CellSelection && selection.$anchorCell.start(-1) === start) {
		const { top, bottom, left, right } = table.map.rectBetween(
			selection.$anchorCell.pos - start,
			selection.$headCell.pos - start,
		)
		const [first, past] = axis === 'row' ? [top, bottom] : [left, right]
		if (cell[axis][0] >= first && cell[axis][0] < past)
			return [lineOf(table, axis, first)[0], lineOf(table, axis, past - 1)[1]]
	}
	return cell[axis]
}

/** Whether no merged cell crosses the line before row or column `index`. */
export const isFree = (table: TableAt, axis: Axis, index: number) => {
	if (index <= 0 || index >= count(table, axis)) return true
	for (let other = 0; other < count(table, across(axis)); other++)
		if (cellPos(table, axis, index, other) === cellPos(table, axis, index - 1, other))
			return false
	return true
}

/** With the ones merged to them, which can't be moved or copied apart. */
export const withMerged = (table: TableAt, axis: Axis, [first, past]: Lines): Lines => {
	while (!isFree(table, axis, first)) first--
	while (!isFree(table, axis, past)) past++
	return [first, past]
}

/** The lines rows or columns can be moved to, with those merged to them: not through a merged cell, nor
 * where they are. Line 0 is before the first. */
export const targetsFor = (table: TableAt, axis: Axis, lines: Lines): number[] => {
	const [first, past] = withMerged(table, axis, lines)
	return Array.from({ length: count(table, axis) + 1 }, (_, line) => line).filter(
		(line) => (line < first || line > past) && isFree(table, axis, line),
	)
}

/**
 * A heading row or column is one whose cells are all headings. One cell can be the whole of both the
 * first row and a heading column, or the other way round, where it's merged: it doesn't make the line
 * that has no other cell a heading, if the other line has one. A table that's one cell has a heading row.
 */
export const headingsOf = ({ node, map }: Pick<TableAt, 'node' | 'map'>): Headings => {
	const row = rowIsHeader(map, node, 0)
	const column = columnIsHeader(map, node, 0)
	if (!row || !column) return { row, column }
	const corner = at(map.map, 0)
	const rowHasOthers = map.map.slice(0, map.width).some((cell) => cell !== corner)
	const columnHasOthers = map.map.some(
		(cell, index) => index % map.width === 0 && cell !== corner,
	)
	return { row: rowHasOthers || !columnHasOthers, column: columnHasOthers }
}

/** The last one across the axis. */
export const lastAcross = (table: TableAt, axis: Axis) => count(table, across(axis)) - 1
