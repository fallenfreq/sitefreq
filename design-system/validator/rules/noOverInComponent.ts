import { visit } from 'unist-util-visit'
import type { ElementRule } from '../core.ts'

// A component block (an element named with a hyphen, `layout-card`) puts its blocks in a box of
// its own or, with `display: contents`, in an outer one, so a placed box that's a direct child of
// it sits on the wrong box (docs/design-system/essentials/placing-over.md, "A placed box in a
// component block").
export const noOverInComponent: ElementRule = {
	name: 'no-over-in-component',
	type: 'problem',
	description: `\`sl-over\` on a direct child of a component block (placing-over.md).`,
	check(tree, report) {
		visit(tree, 'element', (element, _index, parent) => {
			if (parent?.type !== 'element' || !parent.tagName.includes('-')) return
			if ((element.properties.className ?? []).includes('sl-over'))
				report({
					message:
						'A placed box that is a direct child of a component block sits on the wrong box: put the block and it side by side in a plain block',
					nodes: [element],
				})
		})
	},
}
