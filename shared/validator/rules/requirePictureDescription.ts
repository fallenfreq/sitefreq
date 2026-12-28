import { visit } from 'unist-util-visit'
import type { ElementRule } from '../core.ts'

export const requirePictureDescription = {
	name: 'require-picture-description',
	check(tree, report) {
		visit(tree, 'element', (element) => {
			// An empty one says the picture is only decoration.
			if (element.tagName !== 'img' || typeof element.properties.alt === 'string') return
			report({
				message:
					'This picture has no description for people who can\'t see it: give it one (alt), or an empty one (alt="") if it\'s only decoration',
				nodes: [element],
			})
		})
	},
} satisfies ElementRule
