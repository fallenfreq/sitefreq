// Made by `pnpm elements:blocks` (client/scripts/elementsHoldingBlocks.mjs): don't edit it.
// Whether each element a theme's rule may name may hold blocks: from the editor's block that holds its
// content there, else HTML's content model. Where it can't, a theme may arrange and size the box's
// own content.
import type { RuleElement } from '@sitefreq/design-system/elements'

export const HOLDS_BLOCKS_BY_ELEMENT = {
	a: true, // transparent in HTML
	button: false, // phrasing only in HTML
	fieldset: true, // flow in HTML
	form: true, // flow in HTML
	input: false, // void in HTML
	label: false, // phrasing only in HTML
	legend: true, // headings in HTML
	output: false, // phrasing only in HTML
	progress: false, // phrasing only in HTML
	select: true, // particular children in HTML
	textarea: false, // nothing in HTML
	article: true, // flow in HTML
	aside: true, // flow in HTML
	footer: true, // flow in HTML
	header: true, // flow in HTML
	main: true, // no fixed content in HTML
	nav: true, // flow in HTML
	section: true, // flow in HTML
	details: true, // flow in HTML
	dialog: true, // flow in HTML
	summary: true, // headings in HTML
	caption: true, // flow in HTML
	table: true, // particular children in HTML
	tbody: true, // the editor's table
	td: true, // the editor's tableCell
	tfoot: true, // particular children in HTML
	th: true, // the editor's tableHeader
	thead: true, // particular children in HTML
	tr: true, // the editor's tableRow
	dd: true, // flow in HTML
	dl: true, // particular children in HTML
	dt: true, // flow in HTML
	li: true, // the editor's listItem, taskItem
	menu: true, // particular children in HTML
	ol: true, // the editor's orderedList
	ul: true, // the editor's bulletList, taskList
	audio: true, // transparent in HTML
	canvas: true, // transparent in HTML
	figcaption: true, // flow in HTML
	figure: true, // flow in HTML
	img: false, // the editor's image
	picture: true, // particular children in HTML
	video: true, // transparent in HTML
	blockquote: true, // the editor's blockquote
	code: false, // the editor's codeBlock
	h1: false, // the editor's heading
	h2: false, // the editor's heading
	h3: false, // the editor's heading
	h4: false, // phrasing only in HTML
	h5: false, // phrasing only in HTML
	h6: false, // phrasing only in HTML
	hr: false, // the editor's horizontalRule
	kbd: false, // phrasing only in HTML
	p: false, // the editor's paragraph
	pre: false, // phrasing only in HTML
	abbr: false, // phrasing only in HTML
	b: false, // phrasing only in HTML
	cite: false, // phrasing only in HTML
	del: true, // transparent in HTML
	dfn: false, // phrasing only in HTML
	em: false, // phrasing only in HTML
	i: false, // phrasing only in HTML
	ins: true, // transparent in HTML
	mark: false, // phrasing only in HTML
	q: false, // phrasing only in HTML
	s: false, // phrasing only in HTML
	small: false, // phrasing only in HTML
	strong: false, // phrasing only in HTML
	sub: false, // phrasing only in HTML
	sup: false, // phrasing only in HTML
	time: false, // phrasing only in HTML
	u: false, // phrasing only in HTML
	div: true, // the editor's div
	span: false, // the editor's icon, span
} satisfies Record<RuleElement, boolean>
