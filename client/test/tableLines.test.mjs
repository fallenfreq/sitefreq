// A table's rows and columns added, deleted, moved and copied, on tables like an author's and on random
// ones. A table is written as its rows, a cell in each place: what's in it, `#` before a heading's.
import { EditorState } from '@tiptap/pm/state'
import { TableMap } from '@tiptap/pm/tables'
import { Mapping } from '@tiptap/pm/transform'
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
	addLine,
	deleteLines,
	duplicateLines,
	mergedCell,
	moveLines,
	splitCell,
	toggleHeading,
} from '../src/tableLines/changes.ts'
import {
	headingsOf,
	howMany,
	lineOf,
	linesIn,
	tableAt,
	targetsFor,
	withMerged,
} from '../src/tableLines/table.ts'
import { block, page } from './editorPage.mjs'

const HEADING = '#'

/** A table from its rows: the same words in places next to each other are one merged cell. */
const tableOf = (rows, colwidths = null) => {
	const isFirst = (text, y, x) => rows[y - 1]?.[x] !== text && rows[y][x - 1] !== text
	return block(
		'table',
		null,
		...rows.map((row, y) =>
			block(
				'tableRow',
				null,
				...row.flatMap((text, x) => {
					const words = text.replace(HEADING, '')
					if (words && !isFirst(text, y, x)) return []
					const past = (list, from) => {
						let index = from + 1
						while (words && list[index] === text) index++
						return index
					}
					const colspan = past(row, x) - x
					const rowspan =
						past(
							rows.map((line) => line[x]),
							y,
						) - y
					return block(
						text.startsWith(HEADING) ? 'tableHeader' : 'tableCell',
						{ colspan, rowspan, colwidth: colwidths?.slice(x, x + colspan) ?? null },
						block('paragraph', null, ...(words ? [words] : [])),
					)
				}),
			),
		),
	)
}

/** The rows `tableOf` would make the table from. */
const rowsOf = (table) => {
	const map = TableMap.get(table)
	assert.equal(map.problems, null, 'a table with a fault in it')
	return Array.from({ length: map.height }, (_, y) =>
		Array.from({ length: map.width }, (_, x) => {
			const cell = table.nodeAt(map.map[y * map.width + x])
			return (cell.type.name === 'tableHeader' ? HEADING : '') + cell.textContent
		}),
	)
}

const widthsOf = (table) => {
	const found = new Set()
	table.descendants((node) => {
		if (node.attrs.colwidth) found.add(node.attrs.colwidth.join())
	})
	return [...found]
}

/** Does something to a table with a paragraph before and after, and gives the table it makes. */
const change = (table, run) => {
	const before = block('paragraph', null, 'before')
	const doc = page(before, table, block('paragraph', null, 'after'))
	const { tr } = EditorState.create({ doc })
	const pos = before.nodeSize
	run(tr, tableAt(doc, pos))
	tr.doc.check()
	assert.equal(tr.doc.childCount, 3)
	assert.ok(tr.doc.firstChild.eq(before) && tr.doc.lastChild.textContent === 'after')
	return { table: tr.doc.child(1), tr, pos }
}
const changed = (rows, run) => rowsOf(change(tableOf(rows), run).table)

/** Checks that a table's heading cells are those that start in its first row or column. */
const hasHeadings = (table, is, why) => {
	const map = TableMap.get(table)
	table.descendants((node, pos) => {
		if (!node.type.name.startsWith('table') || node.type.name === 'tableRow') return
		const { top, left } = map.findCell(pos)
		const isHeading = (is.row && top === 0) || (is.column && left === 0)
		assert.equal(node.type.name === 'tableHeader', isHeading, `${why}: ${node.textContent}`)
	})
}

const LOAVES = [
	['#Loaf', '#Price'],
	['Rye', '3'],
	['Bagel', '2'],
]

describe('a table with a heading row', () => {
	test('a row moved above the heading becomes the heading', () =>
		assert.deepEqual(
			changed(LOAVES, (tr, table) => moveLines(tr, table, 'row', [2, 3], 0)),
			[
				['#Bagel', '#2'],
				['Loaf', 'Price'],
				['Rye', '3'],
			],
		))
	test('the heading row moved down is an ordinary row', () =>
		assert.deepEqual(
			changed(LOAVES, (tr, table) => moveLines(tr, table, 'row', [0, 1], 2)),
			[
				['#Rye', '#3'],
				['Loaf', 'Price'],
				['Bagel', '2'],
			],
		))
	test('a row deleted from the top leaves the next as the heading', () =>
		assert.deepEqual(
			changed(LOAVES, (tr, table) => deleteLines(tr, table, 'row', [0, 1])),
			[
				['#Rye', '#3'],
				['Bagel', '2'],
			],
		))
	test('a column added has a heading cell', () =>
		assert.deepEqual(
			changed(LOAVES, (tr, table) => addLine(tr, table, 'column', 1)),
			[
				['#Loaf', '#', '#Price'],
				['Rye', '', '3'],
				['Bagel', '', '2'],
			],
		))
	test('a copy of the heading row is an ordinary row', () =>
		assert.deepEqual(
			changed(LOAVES, (tr, table) => duplicateLines(tr, table, 'row', [0, 1])),
			[
				['#Loaf', '#Price'],
				['Loaf', 'Price'],
				['Rye', '3'],
				['Bagel', '2'],
			],
		))
	test('the heading taken off, and a heading column put on', () => {
		const plain = changed(LOAVES, (tr, table) => toggleHeading(tr, table, 'row'))
		assert.deepEqual(plain[0], ['Loaf', 'Price'])
		assert.deepEqual(
			changed(plain, (tr, table) => toggleHeading(tr, table, 'column')),
			[
				['#Loaf', 'Price'],
				['#Rye', '3'],
				['#Bagel', '2'],
			],
		)
	})
})

describe('a table with merged cells', () => {
	const DAYS = [
		['When', 'What'],
		['Morning', 'a'],
		['Morning', 'b'],
		['Morning', 'c'],
		['Noon', 'd'],
		['Night', 'e'],
	]
	test('rows merged together move together, one place at a time', () => {
		const moved = changed(DAYS, (tr, table) => {
			assert.deepEqual(withMerged(table, 'row', [2, 3]), [1, 4])
			assert.deepEqual(targetsFor(table, 'row', [2, 3]), [0, 5, 6])
			moveLines(tr, table, 'row', [2, 3], 5)
		})
		assert.deepEqual(moved, [DAYS[0], DAYS[4], DAYS[1], DAYS[2], DAYS[3], DAYS[5]])
	})
	test('a row added among merged ones widens the merged cell', () =>
		assert.deepEqual(
			changed(DAYS, (tr, table) => addLine(tr, table, 'row', 2)),
			[DAYS[0], DAYS[1], ['Morning', ''], ...DAYS.slice(2)],
		))
	test('the row a merged cell starts in deleted, the cell stays in the rest', () =>
		assert.deepEqual(
			changed(DAYS, (tr, table) => deleteLines(tr, table, 'row', [1, 2])),
			[DAYS[0], ...DAYS.slice(2)],
		))
	test('a row added beside a cell merged both ways', () =>
		assert.deepEqual(
			changed(
				[
					['Big', 'Big', '1'],
					['Big', 'Big', '2'],
				],
				(tr, table) => addLine(tr, table, 'row', 1),
			),
			[
				['Big', 'Big', '1'],
				['Big', 'Big', ''],
				['Big', 'Big', '2'],
			],
		))
	test('columns merged together are copied together', () =>
		assert.deepEqual(
			rowsOf(
				change(
					tableOf([
						['Top', 'Top', 'z'],
						['1', '2', '3'],
					]),
					(tr, table) => duplicateLines(tr, table, 'column', [1, 2]),
				).table,
			)[1],
			['1', '2', '1', '2', '3'],
		))
})

// All of the third row is merged with the second, and of the third column with the second.
describe('rows or columns merged whole are one, as a person sees them', () => {
	const WHOLE = [
		['a', 'b', 'b'],
		['c', 'd', 'd'],
		['c', 'd', 'd'],
		['e', 'f', 'f'],
	]
	test('counted and found as one', () =>
		change(tableOf(WHOLE), (_, table) => {
			assert.deepEqual(linesIn(table, 'row'), [
				[0, 1],
				[1, 3],
				[3, 4],
			])
			assert.deepEqual(lineOf(table, 'row', 2), [1, 3])
			assert.deepEqual(lineOf(table, 'column', 2), [1, 3])
			assert.equal(howMany(table, 'row', [0, 4]), 3)
		}))
	test('moved, they have the cursor and not a selection, as one has', () => {
		const { tr } = change(tableOf(WHOLE), (made, table) =>
			moveLines(made, table, 'row', lineOf(table, 'row', 1), 4),
		)
		assert.equal(tr.selection.constructor.name, 'TextSelection')
		assert.equal(tr.selection.$from.parent.textContent, 'c')
	})
})

test('a table of one heading cell can stop being a heading', () =>
	assert.deepEqual(
		changed([['#One']], (tr, table) => toggleHeading(tr, table, 'row')),
		[['One']],
	))

describe('a heading cell merged into the body', () => {
	const MERGED = [
		['#Loaf', '#Price'],
		['#Loaf', '3'],
	]
	test("isn't a heading column", () =>
		assert.deepEqual(
			changed(MERGED, (tr, table) => addLine(tr, table, 'row', 2)),
			[...MERGED, ['', '']],
		))
	test('split, leaves an ordinary cell below the heading', () =>
		assert.deepEqual(
			changed(MERGED, (tr, table) => splitCell(tr, { table, pos: table.pos + 2 })),
			[
				['#Loaf', '#Price'],
				['', '3'],
			],
		))
})

test('a merged cell split keeps its settings and its words, and its columns their widths', () => {
	const merged = block(
		'table',
		null,
		block(
			'tableRow',
			null,
			block(
				'tableCell',
				{ colspan: 2, colwidth: [100, 200], id: 'prices' },
				block('paragraph', null, 'Words'),
			),
		),
	)
	const cell = mergedCell(EditorState.create({ doc: page(merged) }))
	assert.equal(cell.pos, 2)
	const { table } = change(merged, (tr, at) => splitCell(tr, { table: at, pos: at.pos + 2 }))
	assert.deepEqual(rowsOf(table), [['Words', '']])
	assert.deepEqual(widthsOf(table), ['100', '200'])
	assert.deepEqual(
		table.firstChild.children.map(({ attrs }) => attrs.id),
		['prices', null],
	)
})

test('each column keeps its width, and a new one has none', () => {
	const table = tableOf([['a', 'b', 'c']], [100, 200, 300])
	const widths = (run) => widthsOf(change(table, run).table)
	assert.deepEqual(
		widths((tr, at) => moveLines(tr, at, 'column', [0, 1], 3)),
		['200', '300', '100'],
	)
	assert.deepEqual(
		widths((tr, at) => addLine(tr, at, 'column', 1)),
		['100', '200', '300'],
	)
})

// A picture on its way to an empty cell isn't in the page yet: what shows where it goes is a place
// that follows the page's changes (pictureUploads.ts).
describe('a place waiting in an empty cell', () => {
	const EMPTY = [
		['', '', ''],
		['', '', ''],
		['', '', ''],
	]
	/** Where a place in the cell at a row and column is after: that cell's row and column, or null. */
	const follow = (rows, [row, column], run) => {
		let from
		const { table, tr, pos } = change(tableOf(rows), (made, at) => {
			from = pos0(at) + at.map.map[row * at.map.width + column] + 1
			run(made, at)
		})
		const { pos: to, deleted } = new Mapping(tr.mapping.maps).mapResult(from, 1)
		if (deleted) return null
		const { top, left } = TableMap.get(table).findCell(tr.doc.resolve(to).before(3) - pos - 1)
		return [top, left]
	}
	const pos0 = ({ pos }) => pos + 1

	test('goes with its column as another is moved past it', () => {
		const past = (tr, at) => moveLines(tr, at, 'column', [0, 1], 2)
		assert.deepEqual(follow(EMPTY, [1, 1], past), [1, 0])
		assert.deepEqual(follow(EMPTY, [1, 2], past), [1, 2])
	})
	test('goes with its row as another is moved past it', () =>
		assert.deepEqual(
			follow(EMPTY, [1, 1], (tr, at) => moveLines(tr, at, 'row', [0, 1], 2)),
			[0, 1],
		))
	test('goes with its cell as a line is added or deleted before it', () => {
		assert.deepEqual(
			follow(EMPTY, [1, 1], (tr, at) => addLine(tr, at, 'column', 0)),
			[1, 2],
		)
		assert.deepEqual(
			follow(EMPTY, [1, 1], (tr, at) => deleteLines(tr, at, 'row', [0, 1])),
			[0, 1],
		)
	})
	test('stays as its cell stops being a heading', () =>
		assert.deepEqual(
			follow(
				[
					['#', '', ''],
					['#', '', ''],
				],
				[1, 0],
				(tr, at) => moveLines(tr, at, 'column', [2, 3], 0),
			),
			[1, 1],
		))
	test('is gone with its row or column, deleted or moved', () => {
		const gone = (run) => assert.equal(follow(EMPTY, [1, 1], run), null)
		gone((tr, at) => deleteLines(tr, at, 'row', [1, 2]))
		gone((tr, at) => deleteLines(tr, at, 'column', [1, 2]))
		gone((tr, at) => moveLines(tr, at, 'column', [1, 2], 0))
	})
})

// The same numbers each run, so a failure comes round again.
const randomFrom = (seed) => {
	let last = seed
	return (past) => (last = (last * 48271) % 2147483647) % past
}

test('random tables: everything in its place, nothing lost or doubled', () => {
	const random = randomFrom(1)
	const randomRows = () => {
		const [height, width] = [1 + random(5), 1 + random(5)]
		const rows = Array.from({ length: height }, () => Array(width).fill(null))
		let made = 0
		for (let y = 0; y < height; y++)
			for (let x = 0; x < width; x++) {
				if (rows[y][x] !== null) continue
				const isMerged = random(3) === 0
				const down = isMerged ? 1 + random(height - y) : 1
				let along = 1
				while (isMerged && rows[y][x + along] === null && random(2)) along++
				const text = `c${made++}`
				for (let i = y; i < y + down; i++) rows[i].fill(text, x, x + along)
			}
		const isHeading = { row: random(2) === 0, column: random(3) === 0 }
		// A merged cell is a heading if it starts in one.
		const headings = new Set([
			...(isHeading.row ? rows[0] : []),
			...(isHeading.column ? rows.map((row) => row[0]) : []),
		])
		return rows.map((row) => row.map((text) => (headings.has(text) ? HEADING : '') + text))
	}
	const turned = (rows) => rows[0].map((_, x) => rows.map((row) => row[x]))
	const bare = (lines) => lines.map((line) => line.map((text) => text.replace(HEADING, '')))

	for (let run = 0; run < 4000; run++) {
		const rows = randomRows()
		const axis = random(2) ? 'row' : 'column'
		const linesOf = (from) => bare(axis === 'row' ? from : turned(from))
		const table = tableOf(rows)
		const headings = headingsOf({ node: table, map: TableMap.get(table) })
		const lines = linesOf(rows)
		const first = random(lines.length)
		const past = first + 1 + random(lines.length - first)
		const why = `run ${run}: ${axis} ${first}-${past} of ${JSON.stringify(rows)}`

		const linesAfter = (what, run) => {
			const { table: after } = change(table, run)
			hasHeadings(after, headings, `${why}, ${what}`)
			return linesOf(rowsOf(after))
		}

		const added = linesAfter('one added', (tr, at) => addLine(tr, at, axis, first))
		assert.deepEqual(added.toSpliced(first, 1), lines, `${why}, one added`)

		if (past - first < lines.length)
			assert.deepEqual(
				linesAfter('deleted', (tr, at) => deleteLines(tr, at, axis, [first, past])),
				lines.toSpliced(first, past - first),
				`${why}, deleted`,
			)

		let merged
		const copied = linesAfter('copied', (tr, at) => {
			merged = withMerged(at, axis, [first, past])
			duplicateLines(tr, at, axis, [first, past])
		})
		const group = lines.slice(...merged)
		assert.deepEqual(copied, lines.toSpliced(merged[1], 0, ...group), `${why}, copied`)

		let to
		const moved = linesAfter('moved', (tr, at) => {
			const targets = targetsFor(at, axis, [first, past])
			to = targets[random(targets.length || 1)] ?? null
			if (to !== null) moveLines(tr, at, axis, [first, past], to)
		})
		if (to === null) continue
		const rest = lines.toSpliced(merged[0], group.length)
		const start = to > merged[0] ? to - group.length : to
		assert.deepEqual(moved, rest.toSpliced(start, 0, ...group), `${why}, moved to ${to}`)
	}
})
