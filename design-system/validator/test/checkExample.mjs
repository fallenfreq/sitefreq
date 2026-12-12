import { fromHtml } from 'hast-util-from-html'
import { check, readStyle } from '../core.ts'

// The names of the rules a docs example breaks: the element rules on its HTML, the CSS rules on
// each element's own style, as the editor runs them on a page's blocks.
export function checkExample(html, elementRules, cssRules) {
	const tree = fromHtml(html, { fragment: true })
	const found = check(tree, elementRules)
	const walk = (node) => {
		if (node.type === 'element' && typeof node.properties.style === 'string')
			found.push(...check(readStyle(node.properties.style), cssRules))
		node.children?.forEach(walk)
	}
	walk(tree)
	return found.map(({ rule }) => rule)
}
