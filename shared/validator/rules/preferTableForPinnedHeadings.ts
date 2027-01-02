import type { GAP_LAYOUTS } from '@sitefreq/design-system/layouts'
import { visitParents } from 'unist-util-visit-parents'
import { classesOf, isPinned } from '../classes.ts'
import type { ElementRule } from '../core.ts'

// A grid with a pinned heading row or column is data read across and down: a table's cells meet
// edge to edge, so its pinned cells make one strip, where a grid's gaps break it
// (docs/design-system/essentials/scroll-areas.md, "Pinned headings of rows and columns are a table").
const GRIDS = new Set<string>([
	'sl-grid',
	'sl-columns',
	'sl-row',
] satisfies (typeof GAP_LAYOUTS)[number][])

export const preferTableForPinnedHeadings = {
	name: 'prefer-table-for-pinned-headings',
	check(tree, report) {
		visitParents(tree, 'element', (element, ancestors) => {
			if (!isPinned(element)) return
			const parent = ancestors.at(-1)
			if (parent?.type !== 'element' || !classesOf(parent).some((name) => GRIDS.has(name)))
				return
			report({
				message:
					"Pinned headings in a grid don't join into one band as it scrolls. Use a table for rows and columns with pinned headings",
				nodes: [element],
			})
		})
	},
} satisfies ElementRule
