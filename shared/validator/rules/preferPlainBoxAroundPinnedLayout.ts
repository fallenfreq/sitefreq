import { GAP_LAYOUTS } from '@sitefreq/design-system/layouts'
import type { Element } from 'hast'
import { visit } from 'unist-util-visit'
import { classesOf, isPinned } from '../classes.ts'
import type { ElementRule } from '../core.ts'

// A pinned layout has its parent's gap or none, never its own, so its own pinned items aren't told
// the gap beside them (docs/design-system/essentials/scroll-areas.md, "A pinned layout with pinned
// items of its own goes in a plain pinned box").
const gapLayouts = new Set<string>(GAP_LAYOUTS)
const isGapLayout = (element: Element) => classesOf(element).some((name) => gapLayouts.has(name))

export const preferPlainBoxAroundPinnedLayout = {
	name: 'prefer-plain-box-around-pinned-layout',
	check(tree, report) {
		visit(tree, 'element', (element) => {
			if (!isPinned(element) || !isGapLayout(element)) return
			const ownPinned = element.children.some(
				(child) => child.type === 'element' && isPinned(child),
			)
			if (ownPinned)
				report({
					message:
						"This layout's pinned items can't cover the gaps beside them while the layout is pinned too. Pin a plain box around the layout, not the layout itself",
					nodes: [element],
				})
		})
	},
} satisfies ElementRule
