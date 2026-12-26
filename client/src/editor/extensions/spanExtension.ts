import { isLookSpan } from '#/editor/extensions/textStyleMark'
import type { SettingFor } from '#/editor/settingFor'
import { Node, type Attribute } from '@tiptap/vue-3'

/**
 * Whether a span with these classes is an icon: its text is the icon's name, which the icon font
 * draws as the icon.
 */
export const isIcon = (classes: unknown) =>
	String(classes ?? '')
		.split(/\s+/)
		.includes('material-symbols-rounded')

// What a screen reader calls an icon that says something the words around it don't. An icon's only:
// read only on one, so the code view refuses it on any other span, as an attribute the page reads
// counts as kept (cantKeep.ts).
const iconName: Attribute & SettingFor = {
	default: null,
	parseHTML: (el) => (isIcon(el.className) ? el.getAttribute('aria-label') : null),
	renderHTML: (attributes) =>
		attributes['aria-label'] && isIcon(attributes['class'])
			? { 'aria-label': attributes['aria-label'] }
			: null,
	isFor: (attributes) => isIcon(attributes['class']),
}

const Span = Node.create({
	name: 'span',
	inline: true,
	group: 'inline',
	content: 'inline*',
	draggable: true,
	addAttributes() {
		return { 'aria-label': iconName }
	},
	// An icon's text would be read out ("aspect_ratio"), so a screen reader is given its name in
	// place of it, or nothing.
	ownLook({ attrs }) {
		if (!isIcon(attrs['class'])) return null
		return attrs['aria-label'] ? { role: 'img' } : { 'aria-hidden': 'true' }
	},
	// https://tiptap.dev/docs/editor/extensions/custom-extensions/extend-existing#render-html
	parseHTML() {
		return [
			{
				tag: 'span',
				// Text styles are formatting, the text style mark's.
				getAttrs: (el) => (isLookSpan(el) ? false : {}),
			},
		]
	},
	renderHTML({ HTMLAttributes }) {
		// The last elements in the array are the children and 0 is the default content
		return ['span', { ...HTMLAttributes }, 0]
	},
})

export default Span
