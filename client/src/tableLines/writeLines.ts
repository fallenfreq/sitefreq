// Every change to a table's rows or columns is one thing: the table given its lines in a new order,
// some left out, put in again or new. So what a merged cell, a heading and a column's width do is
// said once, here. (prosemirror-tables' own move misplaces three or more merged lines, and its add
// miscounts past a cell merged both ways.)
//
// The order says which lines stay, so nothing is found by comparing: what stays isn't written again,
// and keeps what the page doesn't hold yet, such as a picture on its way to an empty cell.
import { Fragment, type Attrs, type NodeType, type Node as PMNode } from '@tiptap/pm/model'
import type { Transaction } from '@tiptap/pm/state'
import { tableNodeTypes } from '@tiptap/pm/tables'
import { at, headingsOf, type Axis, type Headings, type Lines, type TableAt } from './table'

/** A line the table is to have: one that stays, one put in with what line `line` has, or a new one. */
export type Line = { stays: number } | { putIn: number } | 'new'

const sourceOf = (line: Line) => (line === 'new' ? null : 'stays' in line ? line.stays : line.putIn)
const staysAs = (line: Line) => (line !== 'new' && 'stays' in line ? line.stays : null)

interface Cell {
	node: PMNode
	/** Which of its row's cells it is. */
	index: number
	row: Lines
	column: Lines
}

const cellsOf = ({ node: table, map }: TableAt, split: number | undefined): Cell[] => {
	const cells: Cell[] = []
	table.forEach((row, rowStart) =>
		row.forEach((node, offset, index) => {
			const pos = rowStart + 1 + offset
			const { top, bottom, left, right } = map.findCell(pos)
			cells.push({
				node,
				index,
				row: [top, pos === split ? top + 1 : bottom],
				column: [left, pos === split ? left + 1 : right],
			})
		}),
	)
	return cells
}

// Where a cell over `lines` goes in the new order: once for each time its lines come round again.
// New lines and gaps between its lines are in it, so one put inside a merged cell widens it, and one
// taken out narrows it.
const spansOf = ([first, past]: Lines, order: readonly Line[]): Lines[] => {
	const spans: [number, number][] = []
	let last: number | null = null
	for (const [index, line] of order.entries()) {
		const source = sourceOf(line)
		if (source === null) continue
		if (source < first || source >= past) {
			last = null
			continue
		}
		const span = spans.at(-1)
		if (span && last !== null && source > last) span[1] = index + 1
		else spans.push([index, index + 1])
		last = source
	}
	return spans
}

const isNumber = (value: unknown) => typeof value === 'number'
const colwidthOf = (cell: PMNode): readonly number[] | null => {
	const colwidth: unknown = cell.attrs['colwidth']
	return Array.isArray(colwidth) && colwidth.every(isNumber) ? colwidth : null
}

// Each column's width, which its cells hold: 0 for one with none.
const widthsOf = (cells: readonly Cell[], count: number): number[] => {
	const widths = Array.from({ length: count }, () => 0)
	for (const { node, column } of cells)
		colwidthOf(node)?.forEach((width, index) => (widths[column[0] + index] ||= width))
	return widths
}

// What a row or the table is to hold: a child that stays, with what changes in it, or one put in.
interface Staying {
	stays: number
	change: (pos: number) => void
}
type Child = Staying | PMNode
const isPutIn = (child: Child): child is PMNode => !('stays' in child)

// From the last child to the first, so the places of those still to come stay right.
const writeChildren = (
	tr: Transaction,
	pos: number,
	parent: PMNode,
	children: readonly Child[],
) => {
	const starts: number[] = []
	parent.forEach((_, offset) => starts.push(pos + 1 + offset))
	starts.push(pos + 1 + parent.content.size)
	const remove = (first: number, past: number) => {
		if (first < past) tr.delete(at(starts, first), at(starts, past))
	}
	let past = parent.childCount
	for (const child of children.toReversed()) {
		if (isPutIn(child)) tr.insert(at(starts, past), child)
		else {
			remove(child.stays + 1, past)
			child.change(at(starts, child.stays))
			past = child.stays
		}
	}
	remove(0, past)
}

const changeCell = (tr: Transaction, pos: number, node: PMNode, type: NodeType, attrs: Attrs) => {
	if (node.type !== type) {
		tr.setNodeMarkup(pos, type, { ...node.attrs, ...attrs }, node.marks)
		return
	}
	for (const [name, value] of Object.entries(attrs))
		if (String(node.attrs[name]) !== String(value)) tr.setNodeAttribute(pos, name, value)
}

interface Changes {
	/** Which headings it's to have, if not those it has. */
	headings?: Headings
	/** A merged cell to split, by its place in the table: it keeps its first place, the rest get new ones. */
	split?: number
}

/**
 * Gives a table its rows or columns in a new order. Those that stay keep their order.
 *
 * A heading is the first row or column whatever is in it, so a cell that comes first becomes a
 * heading cell, and one that was in a heading and no longer is an ordinary one.
 */
export const writeLines = (
	tr: Transaction,
	table: TableAt,
	axis: Axis,
	order: readonly Line[],
	{ headings = headingsOf(table), split }: Changes = {},
): void => {
	const { map } = table
	const types = tableNodeTypes(table.node.type.schema)
	const had = headingsOf(table)
	const isIn = (is: Headings, row: number, column: number) =>
		(is.row && row === 0) || (is.column && column === 0)
	const rows: readonly Line[] =
		axis === 'row' ? order : Array.from({ length: map.height }, (_, stays) => ({ stays }))
	const width = axis === 'column' ? order.length : map.width

	const cells = cellsOf(table, split)
	const before = widthsOf(cells, map.width)
	const widths =
		axis === 'row'
			? before
			: order.map((line) => {
					const source = sourceOf(line)
					return source === null ? 0 : at(before, source)
				})
	const widthOver = ([first, past]: Lines) => {
		const own = widths.slice(first, past)
		return own.some(Boolean) ? own : null
	}

	// What starts in each place of the new table: 'taken' where a cell that starts before it is.
	const slots = rows.map(() => Array.from<Child | 'taken' | null>({ length: width }).fill(null))
	for (const cell of cells) {
		let isPlaced = false
		for (const place of spansOf(cell[axis], order)) {
			const row = axis === 'row' ? place : cell.row
			const column = axis === 'column' ? place : cell.column
			for (const line of slots.slice(...row)) line.fill('taken', ...column)

			const { node, index } = cell
			const type = isIn(headings, row[0], column[0])
				? types.header_cell
				: isIn(had, cell.row[0], cell.column[0])
					? types.cell
					: node.type
			const attrs = {
				rowspan: row[1] - row[0],
				colspan: column[1] - column[0],
				colwidth: widthOver(column),
			}
			// A cell is in the row it starts in, so it stays where that row does; across a row, where
			// any column of its does.
			const stays: boolean =
				!isPlaced
				&& (axis === 'row'
					? staysAs(at(order, place[0])) === cell.row[0]
					: order.slice(...place).some((line) => staysAs(line) !== null))
			isPlaced ||= stays
			at(slots, row[0])[column[0]] = stays
				? { stays: index, change: (pos) => changeCell(tr, pos, node, type, attrs) }
				: type.create({ ...node.attrs, ...attrs }, node.content, node.marks)
		}
	}

	const newCell = (row: number, column: number) => {
		const type = isIn(headings, row, column) ? types.header_cell : types.cell
		const cell = type.createAndFill({ colwidth: widthOver([column, column + 1]) })
		if (!cell) throw new Error(`An empty ${type.name} can't be made`)
		return cell
	}
	writeChildren(
		tr,
		table.pos,
		table.node,
		rows.map((line, row): Child => {
			const inRow = at(slots, row).flatMap((slot, column) =>
				slot === 'taken' ? [] : [slot ?? newCell(row, column)],
			)
			const stays = staysAs(line)
			if (stays !== null) {
				const node = table.node.child(stays)
				return { stays, change: (pos) => writeChildren(tr, pos, node, inRow) }
			}
			const source = sourceOf(line)
			const inNew = Fragment.from(inRow.filter(isPutIn))
			return source === null
				? types.row.create(null, inNew)
				: table.node.child(source).copy(inNew)
		}),
	)
}
