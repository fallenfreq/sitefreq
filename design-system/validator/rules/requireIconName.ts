import type { Element, ElementContent } from 'hast'
import { visitParents } from 'unist-util-visit-parents'
import type { ElementRule } from '../core.ts'

// What a screen reader announces by its kind, then by what's in it: with nothing to read in it,
// it's heard as "link" alone, or as an empty heading.
const ANNOUNCED = new Map([
	['a', 'link'],
	['button', 'button'],
	['h1', 'heading'],
	['h2', 'heading'],
	['h3', 'heading'],
	['h4', 'heading'],
	['h5', 'heading'],
	['h6', 'heading'],
	['li', 'list item'],
	['td', 'table cell'],
	['th', 'table cell'],
])
// They show what isn't in their HTML, so there may be something to read: a component block (an
// element named with a hyphen, `layout-card`) can have words of its own.
const SHOW_THEIR_OWN = new Set(['audio', 'iframe', 'input', 'select', 'textarea', 'video'])

const hasIconMarker = ({ properties }: Element) => (properties.className ?? []).includes('sf-icon')
const isFilled = (value: unknown) => typeof value === 'string' && value.trim() !== ''

// The icon itself: a box holding an icon wears `sf-icon` too.
const isIcon = (element: Element) =>
	hasIconMarker(element) && element.children.every(({ type }) => type === 'text')

const isRead = (part: ElementContent, isInIcon = false): boolean => {
	// An icon's text is its name in the icon font, not words.
	if (part.type === 'text') return !isInIcon && isFilled(part.value)
	if (part.type !== 'element' || part.properties.ariaHidden === 'true') return false
	if (isFilled(part.properties.ariaLabel) || isFilled(part.properties.alt)) return true
	if (SHOW_THEIR_OWN.has(part.tagName) || part.tagName.includes('-')) return true
	return part.children.some((child) => isRead(child, isInIcon || hasIconMarker(part)))
}

export const requireIconName: ElementRule = {
	name: 'require-icon-name',
	type: 'problem',
	description: `An icon with no name (\`aria-label\`) in a link, button, heading, list item or table cell that has nothing else for a screen reader to read (page-format.md, "Icons").`,
	check(tree, report) {
		// Several icons in one (five stars in a cell) are one result.
		const iconsIn = new Map<Element, [Element, ...Element[]]>()
		visitParents(tree, 'element', (icon, ancestors) => {
			if (!isIcon(icon)) return
			const around = [...ancestors, icon]
				.filter((ancestor) => ancestor.type === 'element')
				.reverse()
				.find(({ tagName }) => ANNOUNCED.has(tagName))
			if (!around || isRead(around)) return
			const others = iconsIn.get(around)
			if (others) others.push(icon)
			else iconsIn.set(around, [icon])
		})
		for (const [{ tagName }, icons] of iconsIn)
			report({
				message: `A screen reader has nothing to read in this ${ANNOUNCED.get(tagName)}: give ${icons.length > 1 ? 'one of its icons' : 'its icon'} a name, such as aria-label="Home"`,
				nodes: icons,
			})
	},
}
