import { walk } from '@eslint/css-tree'
import type { CssRule } from '../core.ts'

const containerUnits = new Set(['cqw', 'cqh', 'cqi', 'cqb', 'cqmin', 'cqmax'])

export const noContainerUnits: CssRule = {
	name: 'no-container-units',
	type: 'problem',
	description: `In any CSS: a container query unit (\`cqw\`, \`cqh\`, \`cqi\`, \`cqb\`, \`cqmin\`, \`cqmax\`) (responsive.md, "Container query units").`,
	check(tree, report) {
		walk(tree, (node) => {
			if (node.type === 'Dimension' && containerUnits.has(node.unit.toLowerCase()))
				report({
					message: `${node.unit} is sized by a container the system places, not one you choose`,
					nodes: [node],
				})
		})
	},
}
