import {
	COLLAPSE_HOSTS,
	COLLAPSE_PREFIX,
	COLLAPSING_LAYOUTS,
	COLUMN_LAYOUTS,
} from '@sitefreq/shared/layouts'
import type { Element } from 'hast'
import { visitParents } from 'unist-util-visit-parents'
import type { ElementRule } from '../core.ts'

const hosts = new Set<string>(COLLAPSE_HOSTS)
const collapsing = new Set<string>(COLLAPSING_LAYOUTS)
const columnLayouts = new Set<string>(COLUMN_LAYOUTS)
const classesOf = (element: Element) => element.properties.className ?? []

export const noCollapseStraightInColumns: ElementRule = {
	name: 'no-collapse-straight-in-columns',
	type: 'problem',
	description: `A layout that collapses in a column of a split, Columns or a grid, with no other container between; one in an inset with none between isn't flagged (responsive.md, "Which box is the container").`,
	check(tree, report) {
		visitParents(tree, 'element', (element, ancestors) => {
			const classes = classesOf(element)
			if (
				!classes.some((name) => collapsing.has(name))
				|| !classes.some((name) => name.startsWith(COLLAPSE_PREFIX))
			)
				return
			// What collapses queries the nearest layout around it that is a container. Two rarer
			// cases of the collapse layer aren't followed: a layout in a spot sized by its content
			// isn't a container, and none outside a popover is a container for what's in it.
			const measured = ancestors
				.filter((ancestor) => ancestor.type === 'element')
				.reverse()
				.find((ancestor) => classesOf(ancestor).some((name) => hosts.has(name)))
			// The message doesn't name the layout around: it may be a block's own, which the page
			// builder never typed (a to-do item is a split).
			if (measured && classesOf(measured).some((name) => columnLayouts.has(name)))
				report({
					message:
						"Stacks by the width of the whole layout around it, not its column's: put it in an sl-stack in the column",
					nodes: [element],
				})
		})
	},
}
