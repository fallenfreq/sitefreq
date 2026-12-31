import type { ELEMENTS_WITH_A_THEME_LOOK } from '@sitefreq/design-system/elements'

// What the theme states page draws in each row: one thing a theme can draw, written as an author
// writes it (element-markers.md, "How each is worn"). The page adds the state, colour role and
// loudness classes; a sample holds only what it is.

/** An element of a sample, with its own content. */
export interface SampleElement {
	tag: string
	classes?: readonly string[]
	attrs?: Readonly<Record<string, string>>
	/** Words and elements inside it, in order. */
	content?: readonly (string | SampleElement)[]
}

/** One row's thing: the element the states go on, and what it needs round it to be drawn. */
export interface StateSample extends SampleElement {
	classes: readonly string[]
	/** The elements it sits in, outermost first, as a list item needs its list. */
	within?: readonly Omit<SampleElement, 'content'>[]
}

type ElementWithALook = (typeof ELEMENTS_WITH_A_THEME_LOOK)[number]

// A small picture of its own, so the image needs no file.
const PICTURE =
	"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='32'%3E%3Crect width='48' height='32' fill='%23c8a5ff'/%3E%3C/svg%3E"

const item = (words: string): SampleElement => ({ tag: 'li', content: [words] })

/**
 * Each element a theme can give a look, wearing `sf` (the marker these rows stand for), and a field
 * `sf-field` too, as fields are written (element-markers.md, "How each is worn"). Typed by the
 * design system's list, so an element added there and missing here fails the typecheck.
 */
export const ELEMENT_SAMPLES: Readonly<Record<ElementWithALook, StateSample>> = {
	// Controls and forms
	a: { tag: 'a', classes: ['sf'], attrs: { href: '#' }, content: ['A link'] },
	button: { tag: 'button', classes: ['sf'], attrs: { type: 'button' }, content: ['A button'] },
	fieldset: {
		tag: 'fieldset',
		classes: ['sf'],
		content: [{ tag: 'legend', content: ['Delivery'] }, 'Leave it by the door'],
	},
	form: { tag: 'form', classes: ['sf'], content: ['A form'] },
	input: {
		tag: 'input',
		classes: ['sf', 'sf-field'],
		attrs: { type: 'text', value: 'Some words' },
	},
	label: { tag: 'label', classes: ['sf'], content: ['A label'] },
	legend: {
		tag: 'legend',
		classes: ['sf'],
		within: [{ tag: 'fieldset' }],
		content: ['Delivery'],
	},
	output: { tag: 'output', classes: ['sf'], content: ['42'] },
	progress: { tag: 'progress', classes: ['sf'], attrs: { value: '60', max: '100' } },
	select: {
		tag: 'select',
		classes: ['sf', 'sf-field'],
		content: [{ tag: 'option', content: ['An option'] }],
	},
	textarea: { tag: 'textarea', classes: ['sf', 'sf-field'], content: ['Some words'] },
	// Landmarks
	article: { tag: 'article', classes: ['sf'], content: ['An article'] },
	aside: { tag: 'aside', classes: ['sf'], content: ['An aside'] },
	footer: { tag: 'footer', classes: ['sf'], content: ['A footer'] },
	header: { tag: 'header', classes: ['sf'], content: ['A header'] },
	main: { tag: 'main', classes: ['sf'], content: ['The main part'] },
	nav: { tag: 'nav', classes: ['sf'], content: ['A nav bar'] },
	section: { tag: 'section', classes: ['sf'], content: ['A section'] },
	// Disclosure and modals: a dialog drawn open where it stands, as one floating over the grid
	// would hide the rows under it.
	details: {
		tag: 'details',
		classes: ['sf'],
		attrs: { open: '' },
		content: [{ tag: 'summary', content: ['More'] }, 'The rest'],
	},
	dialog: {
		tag: 'dialog',
		classes: ['sf'],
		attrs: { open: '', style: 'position: static' },
		content: ['A dialog'],
	},
	summary: {
		tag: 'summary',
		classes: ['sf'],
		within: [{ tag: 'details', attrs: { open: '' } }],
		content: ['More'],
	},
	// Tables
	caption: {
		tag: 'caption',
		classes: ['sf'],
		within: [{ tag: 'table' }],
		content: ['A caption'],
	},
	table: {
		tag: 'table',
		classes: ['sf'],
		content: [
			{
				tag: 'tbody',
				content: [{ tag: 'tr', content: [{ tag: 'td', content: ['A cell'] }] }],
			},
		],
	},
	tbody: {
		tag: 'tbody',
		classes: ['sf'],
		within: [{ tag: 'table' }],
		content: [{ tag: 'tr', content: [{ tag: 'td', content: ['A cell'] }] }],
	},
	td: {
		tag: 'td',
		classes: ['sf'],
		within: [{ tag: 'table' }, { tag: 'tbody' }, { tag: 'tr' }],
		content: ['A cell'],
	},
	tfoot: {
		tag: 'tfoot',
		classes: ['sf'],
		within: [{ tag: 'table' }],
		content: [{ tag: 'tr', content: [{ tag: 'td', content: ['A total'] }] }],
	},
	th: {
		tag: 'th',
		classes: ['sf'],
		within: [{ tag: 'table' }, { tag: 'thead' }, { tag: 'tr' }],
		content: ['A heading'],
	},
	thead: {
		tag: 'thead',
		classes: ['sf'],
		within: [{ tag: 'table' }],
		content: [{ tag: 'tr', content: [{ tag: 'th', content: ['A heading'] }] }],
	},
	tr: {
		tag: 'tr',
		classes: ['sf'],
		within: [{ tag: 'table' }, { tag: 'tbody' }],
		content: [{ tag: 'td', content: ['A row'] }],
	},
	// Lists
	dd: { tag: 'dd', classes: ['sf'], within: [{ tag: 'dl' }], content: ['A description'] },
	dl: {
		tag: 'dl',
		classes: ['sf'],
		content: [
			{ tag: 'dt', content: ['A term'] },
			{ tag: 'dd', content: ['Its description'] },
		],
	},
	dt: { tag: 'dt', classes: ['sf'], within: [{ tag: 'dl' }], content: ['A term'] },
	li: { tag: 'li', classes: ['sf'], within: [{ tag: 'ul' }], content: ['A list item'] },
	menu: { tag: 'menu', classes: ['sf'], content: [item('One'), item('Two')] },
	ol: { tag: 'ol', classes: ['sf'], content: [item('One'), item('Two')] },
	ul: { tag: 'ul', classes: ['sf'], content: [item('One'), item('Two')] },
	// Media: an audio player is hidden unless it shows its controls.
	audio: { tag: 'audio', classes: ['sf'], attrs: { controls: '' } },
	canvas: { tag: 'canvas', classes: ['sf'], attrs: { width: '48', height: '32' } },
	figcaption: {
		tag: 'figcaption',
		classes: ['sf'],
		within: [{ tag: 'figure' }],
		content: ['A caption'],
	},
	figure: {
		tag: 'figure',
		classes: ['sf'],
		content: [
			{ tag: 'img', attrs: { src: PICTURE, alt: 'A lilac square' } },
			{ tag: 'figcaption', content: ['A caption'] },
		],
	},
	img: { tag: 'img', classes: ['sf'], attrs: { src: PICTURE, alt: 'A lilac square' } },
	picture: {
		tag: 'picture',
		classes: ['sf'],
		content: [{ tag: 'img', attrs: { src: PICTURE, alt: 'A lilac square' } }],
	},
	video: { tag: 'video', classes: ['sf'], attrs: { controls: '', width: '96', height: '54' } },
	// Block text
	blockquote: { tag: 'blockquote', classes: ['sf'], content: ['A quote'] },
	code: { tag: 'code', classes: ['sf'], content: ['some_code()'] },
	h1: { tag: 'h1', classes: ['sf'], content: ['Heading 1'] },
	h2: { tag: 'h2', classes: ['sf'], content: ['Heading 2'] },
	h3: { tag: 'h3', classes: ['sf'], content: ['Heading 3'] },
	h4: { tag: 'h4', classes: ['sf'], content: ['Heading 4'] },
	h5: { tag: 'h5', classes: ['sf'], content: ['Heading 5'] },
	h6: { tag: 'h6', classes: ['sf'], content: ['Heading 6'] },
	hr: { tag: 'hr', classes: ['sf'] },
	kbd: { tag: 'kbd', classes: ['sf'], content: ['Ctrl'] },
	p: { tag: 'p', classes: ['sf'], content: ['A paragraph'] },
	pre: { tag: 'pre', classes: ['sf'], content: ['Set out\n  as written'] },
	// Inline text
	abbr: { tag: 'abbr', classes: ['sf'], attrs: { title: 'for example' }, content: ['e.g.'] },
	b: { tag: 'b', classes: ['sf'], content: ['Bold'] },
	cite: { tag: 'cite', classes: ['sf'], content: ['A title'] },
	del: { tag: 'del', classes: ['sf'], content: ['Taken out'] },
	dfn: { tag: 'dfn', classes: ['sf'], content: ['A term'] },
	em: { tag: 'em', classes: ['sf'], content: ['Stressed'] },
	i: { tag: 'i', classes: ['sf'], content: ['Set apart'] },
	ins: { tag: 'ins', classes: ['sf'], content: ['Put in'] },
	mark: { tag: 'mark', classes: ['sf'], content: ['Marked'] },
	q: { tag: 'q', classes: ['sf'], content: ['A quote'] },
	s: { tag: 's', classes: ['sf'], content: ['No longer true'] },
	small: { tag: 'small', classes: ['sf'], content: ['Small print'] },
	strong: { tag: 'strong', classes: ['sf'], content: ['Important'] },
	sub: { tag: 'sub', classes: ['sf'], content: ['2'] },
	sup: { tag: 'sup', classes: ['sf'], content: ['2'] },
	time: {
		tag: 'time',
		classes: ['sf'],
		attrs: { datetime: '2026-12-22' },
		content: ['22 December'],
	},
	u: { tag: 'u', classes: ['sf'], content: ['Marked out'] },
}

// The app's icons are words drawn by its icon font, marked so a translation leaves them as they are.
const icon = (name: string): SampleElement => ({
	tag: 'span',
	classes: ['material-symbols-rounded', 'sf-icon'],
	attrs: { 'aria-hidden': 'true', translate: 'no' },
	content: [name],
})

/**
 * Each element marker but `sf`, which the element rows stand for. Keyed by the marker's name; a
 * check compares the keys with the vocabulary both ways.
 */
export const MARKER_SAMPLES: Readonly<Record<string, StateSample>> = {
	'sf-chip': {
		tag: 'button',
		classes: ['sf', 'sf-chip', 'sf-single-line'],
		attrs: { type: 'button' },
		content: ['A filter'],
	},
	'sf-menu-item': {
		tag: 'button',
		classes: ['sf', 'sf-menu-item'],
		attrs: { type: 'button', role: 'menuitem' },
		within: [{ tag: 'div', attrs: { role: 'menu' } }],
		content: ['A command'],
	},
	'sf-button': {
		tag: 'a',
		classes: ['sf', 'sf-button'],
		attrs: { href: '#' },
		content: ['A call to action'],
	},
	'sf-switch': {
		tag: 'button',
		classes: ['sf', 'sf-switch'],
		attrs: {
			type: 'button',
			role: 'switch',
			'aria-checked': 'false',
			'aria-label': 'Dark mode',
		},
		content: [{ tag: 'span', classes: ['sf-thumb'] }],
	},
	'sf-thumb': {
		tag: 'span',
		classes: ['sf-thumb'],
		within: [
			{
				tag: 'button',
				classes: ['sf', 'sf-switch'],
				attrs: {
					type: 'button',
					role: 'switch',
					'aria-checked': 'false',
					'aria-label': 'Dark mode',
				},
			},
		],
	},
	// How big a track is, is its component's.
	'sf-track': {
		tag: 'div',
		classes: ['sf-track', 'sf-boundary'],
		attrs: {
			role: 'progressbar',
			'aria-label': 'Uploading',
			'aria-valuenow': '40',
			style: 'inline-size: 8rem; block-size: 0.75rem; overflow: clip',
		},
		content: [
			{
				tag: 'div',
				classes: ['sf-bg-primary_ink'],
				attrs: { style: 'inline-size: 40%; block-size: 100%' },
			},
		],
	},
	// Where a toast sits on the screen is its component's; here it stands in its row.
	'sf-toast': {
		tag: 'div',
		classes: ['sf-toast', 'sf-depth-2', 'sf-is-overlay'],
		attrs: { role: 'status' },
		content: ['Saved'],
	},
	'sf-icon': {
		tag: 'span',
		classes: ['material-symbols-rounded', 'sf-icon'],
		attrs: { 'aria-hidden': 'true', translate: 'no' },
		content: ['close'],
	},
	'sf-single-line': { tag: 'span', classes: ['sf-single-line'], content: ['One line of text'] },
	'sf-text-block': {
		tag: 'div',
		classes: ['sf-text-block'],
		content: ['Running text in a box whose element doesn’t say it holds text.'],
	},
	'sf-code-block': {
		tag: 'div',
		classes: ['sf-code-block'],
		content: [{ tag: 'pre', content: ['const total = 3'] }],
	},
	'sf-cell': { tag: 'span', classes: ['sf-cell'], content: ['A cell'] },
	'sf-drag-handle': {
		tag: 'span',
		classes: ['sf-drag-handle', 'sf-depth-1', 'sf-is-overlay'],
		attrs: { 'aria-label': 'Drag to move' },
		content: [icon('drag_indicator')],
	},
	// A swatch's and an avatar's size are their component's.
	'sf-swatch': {
		tag: 'span',
		classes: ['sf-swatch'],
		attrs: { style: 'background-color: #c8a5ff; inline-size: 1.5rem; block-size: 1.5rem' },
	},
	'sf-tag': { tag: 'span', classes: ['sf-tag', 'sf-single-line'], content: ['Recipe'] },
	'sf-status': { tag: 'span', classes: ['sf-status', 'sf-single-line'], content: ['Draft'] },
	'sf-counter': { tag: 'span', classes: ['sf-counter', 'sf-single-line'], content: ['3'] },
	'sf-badge': {
		tag: 'span',
		classes: ['sf-badge'],
		attrs: { role: 'img', 'aria-label': 'Something new' },
	},
	'sf-avatar': {
		tag: 'span',
		classes: ['sf-avatar'],
		attrs: { style: 'inline-size: 2.5rem; block-size: 2.5rem' },
		content: ['AB'],
	},
	'sf-field': {
		tag: 'input',
		classes: ['sf', 'sf-field'],
		attrs: { type: 'text', value: 'Some words', 'aria-label': 'A field' },
	},
	// A scrim's place (over the whole screen) is its component's; here it's a box in its row.
	'sf-scrim': {
		tag: 'div',
		classes: ['sf-scrim'],
		attrs: { style: 'inline-size: 6rem; block-size: 3rem' },
	},
	'sf-content-frame': {
		tag: 'div',
		classes: ['sf-content-frame'],
		content: [{ tag: 'div', attrs: { contenteditable: 'true' }, content: ['Type here'] }],
	},
}

/** A box: a card, which is a depth, not a marker. */
export const BOX_SAMPLE: StateSample = {
	tag: 'div',
	classes: ['sf-depth-1'],
	content: ['A card'],
}
