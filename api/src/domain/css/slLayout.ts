import {
	COLLAPSE_HOSTS,
	COLLAPSE_PREFIX,
	GAP_LAYOUTS,
	HIDE_PREFIX,
	SHAPES,
	SHOW_PREFIX,
} from '@sitefreq/design-system/layouts'
import type { CollapseThreshold } from '../collapseThresholds.js'
import { throughNodeViews } from './nodeViewSelectors.js'

// What each sl- class does: how it moves, flows and aligns what's inside it. Arrangement is
// the maintainer's to decide, not a theme's, so it's written here rather than as rules; the
// class names stay in the DB vocabulary. A theme's rules on sl- classes set looks only (the
// hidden scrollbar, a scroll frame's arrows) and shape layout through the tokens read here
// (spacing steps, page margin and width). Every theme's rules are scoped (@scope), and scope
// beats order, so nothing here stops one setting layout; holding themes to looks is the
// validator's job (not built). Within this block,
// two layouts on one element are settled by name order (the order they're written in from the DB);
// modifiers come after them.
//   sl-stack — padded by the padding it's given (sf-padding-*), as a default in the lowest
//     layer, so any padding the theme gives the box wins. A centred column (sl-center) pads
//     only its sides.
//   sl-row — joins the parent grid's columns (subgrid). Gaps follow the parent's. Only
//     changes where cells are drawn; reading and tab order stay the source order.
//   sl-inset — a stack whose side margins are grid tracks, so its own child can opt into them
//     (sl-bleed) instead of pulling itself out with a negative margin. The margin is
//     --sfx-inset-margin: inherited from the inset it sits in, else the page margin. A plain
//     box only reads it, so it never picks up stray padding. The content column stops at
//     --sfx-inset-width, which an inset sets on itself (the page width; a card's is none: a
//     length larger than any screen, as a % can't be measured into a length, slCombined.ts) and is
//     inherited the same way; each margin is the larger of the set margin and half the leftover
//     width, so the column centres. sl-bleed only means something inside an sl-inset, so its
//     rules are in slCombined.ts, a box deeper in the inset that bleeds included.
//   A document in an inset — its blocks are the inset's items, though TipTap puts two boxes
//     between: the box it mounts the document in, and the document. The mount box spans the
//     inset's edges and the document pads itself to the inset line (the same sum, its % reading
//     the mount box), so the blocks sit on the inset line. The document isn't a grid: it stays a
//     container (hide/show and collapse query it, a size container can't take its parent's
//     columns) and its blocks keep their own flow. So a block bleeds by pulling out of the
//     padding instead of spanning a track (slCombined.ts). The mount box, marked page-content,
//     has to be the inset's own item. Outside an inset, a document has no margins of its own.
//   A surface as inset — the box's own padding (a theme decision) becomes the margins, for
//     it and everything inside, so a card looks unchanged and its children can bleed to its
//     edges. Relies on the theme contract that a surface's padding goes through --sf-padding, which
//     these boxes set on themselves. The page width limit is the page's, not a box's: a box's
//     column is its full width (no limit). A new padding-owning class needs its own entry here.
//   sl-cover — fills at least 100dvh with content centred both axes, spaced by its gap like
//     the other layouts that hold blocks. --sl-cover-min sets another floor: compact (20rem),
//     viewport (100vh), or fill-parent (100% — needs a parent chain with defined heights).
//   sl-aspect-* — the aspect ratios (SHAPES), the one way to set one. An aspect ratio is a
//     height of the box's own, so a row that stretches leaves it its aspect ratio instead of
//     stretching it (and widening it to keep the aspect ratio). A zero-specificity default in the lowest layer: a set height wins, and a picture
//     keeps the reset's sizing.
//   sl-center — a reading column, as wide as its measure allows and centred. Its automatic
//     side margins alone would shrink it to its text in a row or stack, so it fills sideways
//     (not a picture, which keeps its own size), a default in the lowest layer. In a layout
//     aligned sideways it takes its content's width, as the layout's other items do.
//   sl-scroll-* — scroll areas. On sl-scroll-x a swipe that reaches the end stops there instead
//     of carrying on to the page (which can fire the browser's back gesture). A row hides its
//     scrollbar, as a compact row has no room for one; the theme's fades show what's hidden.
//     `scrollbar-width` is one setting for the whole box, so that hides an sl-scroll-y's too.
//     sl-scrollbars keeps them, for content too big to find your way round without (a large
//     grid): an exception to the hiding rather than a rule of its own, so no `::-webkit-scrollbar`
//     rule matches it at all and the browser draws its own.
//     (`::-webkit-scrollbar` stays until the browser floor has `scrollbar-width`: Safari 18.2.)
//     A scroll area is a stacking context (isolation), so what's pinned in it is drawn over its own
//     content only, never over a bar or box outside it, whatever the theme draws on it.
//   sl-scroll-frame — positions overlays on a scroll area's edges; the scroll area fills it
//     and can still shrink (minmax(0, …)). Its decorations have a layer, as the scroll area, a
//     stacking context, would be drawn over one without (placed before it, or in its grid area).
//   sl-pin-* — sticky to one edge of the nearest scroll area, drawn over what scrolls under it,
//     placed boxes (sl-over) included. Top and bottom over left and right, so a header or footer
//     is drawn over a pinned column scrolling under it, whatever the order in the page (a pinned
//     row holding its corner cell included); a part pinned both ways over both (slCombined.ts).
//   tr::before — none, whatever the theme: a browser lays a row's ::before out as a table cell
//     before its first, even placed absolutely, so it moves the row's cells one column along (a
//     theme's cover on a pinned row did). A row's ::after is an empty cell after its last, as wide
//     as the gap between cells, which moves no cell into another column, so it stays.
//   sl-align-x-* / sl-align-y-* — x is sideways and y is up and down, on every layout. After
//     the layouts, so they beat a layout's own alignment (sl-cover's place-items,
//     sl-cluster's align-items). A grid aligns with justify-items (x) and align-items
//     (y); a stack's sideways axis is align-items and its up-down axis justify-content; a
//     cluster's sideways axis is justify-content. Aligned sideways, a layout's items take
//     their content's width instead of the full width.
//   sl-over — sits over the box it's in, out of the flow, held to all four sides: alone it
//     covers the box. Each align word lets go of one side (x-start the end side, y-end the top),
//     so the box takes its content's size there; a centre word keeps both sides and centres it
//     with auto margins, as big as its content (a default in the lowest layer, so a size the
//     theme gives it wins). grid-area: auto, so in a grid (an inset) it sits on the whole box,
//     not its grid area. Drawn over the boxes around it, as the next box is positioned too when
//     it holds a placed box, and would cover an overhang; under a pinned edge (sl-pin-*). Two
//     placed boxes in one box are drawn in the order written. The box it's in is positioned in
//     the lowest layer, so a sticky or
//     floating box stays as it is; not a popover or dialog, which the browser places itself
//     and any author rule would beat. Full screen needs no exception: the browser's own rule
//     there can't be beaten. After sl-scroll-frame, which positions a box too.
//   sl-inset-line — content starts on the inset line of the inset it sits in (same sum as sl-inset;
//     padding's % reads the parent's width, which matches when the element fills it). Outside
//     any inset there's no width to follow (100%), so just the page margin. After sl-inset so
//     it beats sl-inset's own padding, and in the layout layer so it beats a surface's padding on
//     the same element; top/bottom padding stays. Pinned edges win: the
//     sl-scroll-*:has(.sl-pin-*) rules in slCombined.ts (0-2-0) beat this (0-1-0).

// The lists of layouts are shared/'s (layouts.ts), as the validator reads them too.
// The gap a layout puts between its items: its gap class's, else the middle step.
export const LAYOUT_GAP = 'var(--sf-gap, var(--sf-spacing-md))'

export const GAP_LAYOUT_SELECTOR = GAP_LAYOUTS.map((name) => `.${name}`).join(', ')

// Fixed CSS with a child or sibling combinator goes through forBlocks, so it also reaches the
// blocks in a component's content box (nodeViewSelectors.ts). Every theme rule goes through it too
// (generateCss.ts).
export const forBlocks = (selector: string, shown = '', only = '', from = ''): string =>
	throughNodeViews(selector, GAP_LAYOUT_SELECTOR, shown, only, `:not(${OUT_OF_FLOW})`, from)

// The margin before an inset's line: the set margin, or half the width left over past the
// column's limit if that's more. One sum for an inset's tracks, sl-inset-line's padding and a
// document's padding, so they share one line. An inset sets its own width; elsewhere, no
// width set means no limit (100%).
export const LINE_MARGIN =
	'max(var(--sfx-inset-margin, var(--sf-spacing_page)), (100% - var(--sfx-inset-width, 100%)) / 2)'

// A content column with no limit: a raised inset's, wider than any screen. A length, not 100%,
// so the line can be measured into a length (slCombined.ts).
export const NO_WIDTH_LIMIT = '100000px'

// The raised boxes: a surface's padding goes through --sf-padding (an inset on one uses it as
// its margins). And the layouts aligned sideways, whose items take their content's width.
export const RAISED = ':is(.sf-depth-1, .sf-depth-2, .sf-depth-3)'
export const ALIGNED_SIDEWAYS = '.sl-align-x-start, .sl-align-x-center, .sl-align-x-end'
// A box placed over another and aligned sideways (sl-over) is as wide as its content, so it
// never becomes a container (it would be 0 wide): the collapse layer, slCombined.ts.
export const PLACED_SIDEWAYS = `.sl-over:is(${ALIGNED_SIDEWAYS})`

// A document: the box for a page's blocks, which whatever draws a page marks page-document (the
// client's PAGE_DOCUMENT), in the editor and on published pages.
export const DOCUMENT = '.page-document'

// What a component block with nothing in it draws (a nav, or a page frame's place for a page, which
// holds the whole app's page), by the marks the client puts on its box (editor/ownParts.ts): the
// component's own screen, not the document's blocks, so the document's rules for what's deep in it leave
// it out, and those for app screens take it in. A document inside it, the page shown in a frame, is a
// document again. Matches the parts, not the box. Only ever used inside :not(…), :is(…) or :where(…).
export const OWN_PARTS = `[data-own-parts] *, [data-frame-page] *:not([data-frame-page] ${DOCUMENT} *)`

// A document that's an inset's item: the box it's mounted in, which whatever shows a page marks
// page-content, as the inset's own item, and the document in it. Its top-level blocks are the
// inset's items (slCombined.ts, the collapse layer).
export const INSET_DOCUMENT_MOUNT = '.sl-inset > .page-content'
export const INSET_DOCUMENT = `${INSET_DOCUMENT_MOUNT} > ${DOCUMENT}`

// Anything that collapses by its container's width, and anything that swaps (hides or shows)
// by it.
export const COLLAPSE_CLASS_SELECTOR = `[class*="${COLLAPSE_PREFIX}"]`
export const SWAP_CLASS_SELECTOR = `[class*="${HIDE_PREFIX}"], [class*="${SHOW_PREFIX}"]`

// The container every document is (the collapse layer): hiding in a document queries it,
// past any nearer container.
export const DOCUMENT_CONTAINER = 'sf-document'

// What's hidden at each width. sl-hide-below-X hides a block at or below width X and
// sl-show-below-X above it, but the block keeps its place in the page, so a rule that picks
// blocks by place ("after another block") still counts it: a hidden first or last block would
// leave a line or space behind. CSS can't ask whether a block is shown, so the widths are split
// at the breakpoints into bands, each listing every class hidden between its two breakpoints,
// and the rules that count neighbours are written once per band: hiding itself, block spacing
// and the lines between a divide's children. They all read these bands, so they agree.
export interface WidthBand {
	/** A container condition, e.g. `(640px < width <= 768px)`. */
	condition: string
	/** The classes hidden in the band, each as a selector (`.sl-hide-below-md`). */
	hidden: string[]
}

// The bands, narrowest first. The widths are sorted by number to make them, so they share one
// unit (setCollapseThreshold refuses another).
export function widthBands(
	widths: readonly Pick<CollapseThreshold, 'name' | 'value'>[],
): WidthBand[] {
	if (widths.length === 0) return []
	const sorted = widths
		.map((w) => ({ ...w, size: Number.parseFloat(w.value) }))
		.sort((a, b) => a.size - b.size)
	const bands: WidthBand[] = []
	for (let i = 0; i <= sorted.length; i++) {
		const lower = sorted[i - 1]
		const upper = sorted[i]
		const range = [lower && `${lower.value} <`, 'width', upper && `<= ${upper.value}`]
		const hidden = [
			...sorted
				.filter((w) => upper && w.size >= upper.size)
				.map((w) => `.${HIDE_PREFIX}${w.name}`),
			...sorted
				.filter((w) => lower && w.size <= lower.size)
				.map((w) => `.${SHOW_PREFIX}${w.name}`),
		]
		bands.push({ condition: `(${range.filter((part) => part).join(' ')})`, hidden })
	}
	return bands
}

// Sits among the blocks but out of the flow, so it isn't spaced or counted as the block before or
// after another: ProseMirror's gap cursor (its stylesheet floats it) and a placed box (sl-over).
// Only ever used inside :not(…).
export const OUT_OF_FLOW = '.ProseMirror-widget, .sl-over'

// A shown block, as the one before another: shown at every width, it wears none of the hide/show
// classes (with no widths nothing hides); shown in a band, none of the band's hidden classes.
//   Rules use it as ":where(shown) ~ X", which the browser checks from X back to the first block
// that matches: almost always the one just before, so it stays fast on long pages. A rule per
// width instead would search back for a block wearing its one class, past every block before X.
// The slow case left: in a long run of hide/show blocks, each one looks back to the start of the
// run, so in Chrome the work grows with the square of the run's length (much less in WebKit), both
// when a block is added and when the page crosses a width. Blocks that hide together cost nothing
// when they sit in one box and the box hides instead.
//   The classes are named, not matched by part of the class attribute ([class*=…]): before a
// "~", a part-match makes Chrome restyle every later block whenever any block's classes change,
// such as when one is selected.
export const shownAlways = (bands: readonly WidthBand[]): string => {
	const swapping = new Set(bands.flatMap((band) => band.hidden))
	return `:not(${[...swapping, OUT_OF_FLOW].join(', ')})`
}
export const shownIn = (band: WidthBand): string =>
	`:not(${[...band.hidden, OUT_OF_FLOW].join(', ')})`

// Everything in a document whose width comes from its content, because a box around it sizes
// what's inside to fit: a table cell, a cluster's items, a cover's centred items, a layout
// aligned sideways, and the first column of a split with no column widths set (its default
// is auto; the editor's Split block always sets them). A container takes no width from
// its content, so one in here would be 0 wide. Nothing in here becomes one; what it holds
// queries the next box out (the collapse layer). Documents only: app screens put popovers and
// menus inside rows, where what's inside an element isn't laid out by it.
// Anything inside those boxes but the split's column, on any screen (slCombined.ts and reset.ts
// read it too).
export const IN_BOX_SIZED_BY_CONTENT = `:is(td, th, .sl-cluster, .sl-cover, ${ALIGNED_SIDEWAYS}) *`
const AUTO_SPLIT_COLUMN = forBlocks('.sl-split:not([style*="--sl-template"]) > :first-child')
export const SIZED_BY_CONTENT_SELECTOR = [
	`${DOCUMENT} ${IN_BOX_SIZED_BY_CONTENT}:not(${OWN_PARTS})`,
	`${DOCUMENT} ${AUTO_SPLIT_COLUMN}:not(${OWN_PARTS})`,
	`${DOCUMENT} ${AUTO_SPLIT_COLUMN} *:not(${OWN_PARTS})`,
].join(', ')

export const COLLAPSE_HOST_SELECTOR = COLLAPSE_HOSTS.map((name) => `.${name}`).join(', ')

const SHAPE_SELECTOR = Object.keys(SHAPES)
	.map((name) => `.${name}`)
	.join(', ')
const SHAPE_RULES = Object.entries(SHAPES)
	.map(([name, ratio]) => `.${name} { aspect-ratio: ${ratio}; }`)
	.join('\n\t')

export const SL_LAYOUT = `@layer sl-layout {
	${SHAPE_RULES}
	.sl-center { max-width: var(--sl-measure, 65ch); margin-inline: auto; padding-inline: var(--sf-padding); }
	.sl-cluster { display: flex; flex-wrap: wrap; gap: ${LAYOUT_GAP}; align-items: center; }
	.sl-columns { display: grid; grid-template-columns: var(--sl-cols, repeat(auto-fit, minmax(0, 1fr))); gap: ${LAYOUT_GAP}; }
	.sl-cover { display: grid; place-items: center; min-height: var(--sl-cover-min, 100dvh); gap: ${LAYOUT_GAP}; }
	.sl-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(var(--sl-min, 250px), 1fr)); gap: ${LAYOUT_GAP}; }
	.sl-inset {
		display: grid;
		--sfx-inset-width: var(--sf-width_page);
		grid-template-columns: [full-start] ${LINE_MARGIN} [content-start] minmax(0, 1fr) [content-end] ${LINE_MARGIN} [full-end];
		padding-inline: 0;
		row-gap: ${LAYOUT_GAP};
		align-content: start;
	}
	${forBlocks('.sl-inset > *')} { grid-column: content; }
	${INSET_DOCUMENT_MOUNT} { grid-column: full; }
	${INSET_DOCUMENT} { padding-inline: ${LINE_MARGIN}; }
	${RAISED}.sl-inset { --sfx-inset-margin: var(--sf-padding, 0px); --sfx-inset-width: ${NO_WIDTH_LIMIT}; }
	.sl-pin-bottom { position: sticky; bottom: 0; z-index: 3; }
	.sl-pin-left { position: sticky; left: 0; z-index: 2; }
	.sl-pin-right { position: sticky; right: 0; z-index: 2; }
	.sl-pin-top { position: sticky; top: 0; z-index: 3; }
	tr::before { display: none; }
	.sl-row { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; }
	.sl-scroll-frame { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); }
	.sl-scroll-frame::before, .sl-scroll-frame::after { z-index: 1; }
	.sl-scroll-x { overflow-x: auto; overscroll-behavior-x: contain; isolation: isolate; }
	.sl-scroll-x:not(.sl-scrollbars) { scrollbar-width: none; }
	.sl-scroll-x:not(.sl-scrollbars)::-webkit-scrollbar { display: none; }
	.sl-scroll-y { overflow-y: auto; isolation: isolate; }
	.sl-split { display: grid; grid-template-columns: var(--sl-template, auto 1fr); gap: ${LAYOUT_GAP}; }
	.sl-stack { display: flex; flex-direction: column; gap: ${LAYOUT_GAP}; }
	.sl-align-x-center { justify-items: center; }
	.sl-align-x-end { justify-items: end; }
	.sl-align-x-start { justify-items: start; }
	.sl-align-y-center { align-items: center; }
	.sl-align-y-end { align-items: end; }
	.sl-align-y-start { align-items: start; }
	.sl-stack:is(.sl-align-y-start, .sl-align-y-center, .sl-align-y-end) { align-items: stretch; }
	.sl-stack.sl-align-y-center { justify-content: center; }
	.sl-stack.sl-align-y-end { justify-content: end; }
	.sl-stack.sl-align-y-start { justify-content: start; }
	.sl-stack.sl-align-x-center { align-items: center; }
	.sl-stack.sl-align-x-end { align-items: end; }
	.sl-stack.sl-align-x-start { align-items: start; }
	.sl-cluster.sl-align-x-center { justify-content: center; }
	.sl-cluster.sl-align-x-end { justify-content: end; }
	.sl-cluster.sl-align-x-start { justify-content: start; }
	.sl-over { position: absolute; inset: 0; grid-area: auto; z-index: 1; }
	.sl-over.sl-align-x-start { inset-inline-end: auto; }
	.sl-over.sl-align-x-end { inset-inline-start: auto; }
	.sl-over.sl-align-x-center { margin-inline: auto; }
	.sl-over.sl-align-y-start { inset-block-end: auto; }
	.sl-over.sl-align-y-end { inset-block-start: auto; }
	.sl-over.sl-align-y-center { margin-block: auto; }
	.sl-inset-line { padding-inline: ${LINE_MARGIN}; }
}
@layer reset {
	.sl-stack:not(.sl-center) { padding: var(--sf-padding); }
	:where(${SHAPE_SELECTOR}) { height: min-content; }
	.sl-center:not(img, svg, video, canvas, audio, iframe, embed, object) { width: -webkit-fill-available; width: stretch; }
	${forBlocks(`:is(${ALIGNED_SIDEWAYS}) > .sl-center`)} { width: auto; }
	:where(:not(dialog, [popover])):has(> .sl-over) { position: relative; }
	.sl-over.sl-align-x-center { inline-size: fit-content; }
	.sl-over.sl-align-y-center { block-size: fit-content; }
}
`
