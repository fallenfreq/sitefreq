import type { Element } from 'hast'
import { visit } from 'unist-util-visit'
import { classesOf } from '../classes.ts'
import type { ElementRule } from '../core.ts'

// A table's row is pinned as one box, its <tr>, so it's drawn as one while content passes under
// it; cells pinned one by one are drawn one by one (docs/design-system/essentials/scroll-areas.md,
// "A table's row is pinned whole"). One result per row, naming its pinned cells; a pinned row's
// own cells pinned as well are named too, as the theme draws on both.
const CELLS = new Set(['th', 'td'])
const ACROSS = new Set(['sl-pin-top', 'sl-pin-bottom'])

const isPinnedCell = (cell: Element['children'][number]): cell is Element =>
	cell.type === 'element'
	&& CELLS.has(cell.tagName)
	&& classesOf(cell).some((name) => ACROSS.has(name))

export const preferPinnedRow = {
	name: 'prefer-pinned-row',
	check(tree, report) {
		visit(tree, 'element', (row) => {
			if (row.tagName !== 'tr') return
			const [first, ...rest] = row.children.filter(isPinnedCell)
			if (!first) return
			report({
				message:
					'Pin this row to the top or bottom, not its cells: cells pinned there are drawn one by one as content passes under them',
				nodes: [first, ...rest],
			})
		})
	},
} satisfies ElementRule
