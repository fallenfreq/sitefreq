import { mergeAttributes, Node } from '@tiptap/vue-3'

// The icon font's class (client/src/assets/material-symbols.css), which tells an icon from any other
// span.
const FONT = 'material-symbols-rounded'
/** An icon in a page's HTML. As an attribute, as it tells the kind: the code view keeps it. */
export const ICON_TAG = `span[class~="${FONT}"]`

// Its name for a screen reader, less the spaces round it: one of spaces only is none.
const named = (value: unknown) => (typeof value === 'string' && value.trim()) || null

/**
 * An icon in a line of text: a span holding its name in the icon font, which draws it as the icon
 * (docs/design-system/essentials/page-format.md, "Icons"). One thing with nothing inside it, as an
 * emoji or a mention is, so a link or formatting goes round it with the words beside it.
 */
export const Icon = Node.create({
	name: 'icon',
	inline: true,
	group: 'inline',
	// Not `draggable`: Chrome leaves what's marked so out of a copy it makes of a published page. An
	// icon that's selected drags anyway.
	addAttributes() {
		return {
			icon: {
				default: '',
				parseHTML: (el) => (el.textContent ?? '').trim(),
				rendered: false,
			},
			// What a screen reader calls one that says something the words around it don't.
			'aria-label': {
				default: null,
				parseHTML: (el) => named(el.getAttribute('aria-label')),
				renderHTML: (attributes) => {
					const name = named(attributes['aria-label'])
					return name ? { 'aria-label': name } : null
				},
			},
		}
	},
	// The icon's name in its font isn't words ("aspect_ratio"), so a screen reader is given its own
	// name in place of it, or nothing, and a translation leaves it (translated, it draws as words).
	ownLook: ({ attrs }) => ({
		class: 'sf-icon',
		translate: 'no',
		...(named(attrs['aria-label']) ? { role: 'img' } : { 'aria-hidden': 'true' }),
	}),
	// Before a span's rule.
	parseHTML: () => [{ tag: ICON_TAG, priority: 60 }],
	renderHTML: ({ node, HTMLAttributes }) => [
		'span',
		mergeAttributes({ class: FONT }, HTMLAttributes),
		String(node.attrs['icon']),
	],
	// In a copy as plain text: as a screen reader has it.
	renderText: ({ node }) => named(node.attrs['aria-label']) ?? '',
})
