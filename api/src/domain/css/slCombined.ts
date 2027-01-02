import { COLLAPSING_LAYOUTS, GAP_LAYOUTS } from '@sitefreq/design-system/layouts'
import {
	ALIGNED_SIDEWAYS,
	COLLAPSE_CLASS_SELECTOR,
	DOCUMENT,
	forBlocks,
	IN_BOX_SIZED_BY_CONTENT,
	INSET_DOCUMENT,
	INSET_DOCUMENT_MOUNT,
	LAYOUT_GAP,
	LINE_MARGIN,
	NO_WIDTH_LIMIT,
	PLACED_SIDEWAYS,
	RAISED,
	SIZED_BY_CONTENT_SELECTOR,
} from './slLayout.js'

// What sl- classes mean together is the maintainer's to decide, not a theme's, so it's
// written here rather than as rules (a rule allows one layout class). Written after the
// DB rules of sl-layout; each selector here already outranks what it competes with.
//   Scrolling cluster — stays on one line, and its items keep their natural width:
//     scrolling replaces both wrapping and squeezing (a squeezed item wraps its own text).
//   Bleed — a child wearing sl-bleed spans its sl-inset parent's margins. An inset that bleeds has
//     the parent's edges, so the parent's inset line carries on through it (a coloured full-bleed
//     box keeps the page line and width limit, not its own padding). Written from the parent
//     (0-3-0) so it only applies where the bleed takes effect and beats the compound selectors for
//     an inset on a surface (0-2-0).
//   Bleed from deeper in — a box can bleed from inside one full-width column: a stack, a layout
//     that has stacked, a document. It can't span the inset's tracks from there (a document isn't
//     a grid either), so it pulls itself out by negative margins to the inset's width, which the
//     inset measures (100cqi, so the inset is a container) and hands down as a length with its
//     line. Two lengths that inherit, so they follow the inset as it resizes (Safari doesn't
//     update one handed down by \`inherit\` when the length it was measured from changes); every
//     box that doesn't pass a bleed on, and isn't where they're measured, sets them to 0 for
//     what's inside it, so nothing depends on order. The pull centres
//     on the box's parent, so any even padding between (a padded stack) is crossed. A minimum
//     width, so it beats a width the box sets itself (an image's width: 100%). It stops at a box
//     that isn't one full-width column (BLEED_STOPS), and at a layout side by side, which
//     hands down 0 by the width it stacks by (the collapse layer). With 0 the pull is nothing, so
//     a stopped box is as it was. A bar's padding (sl-inset-line) is the line; a full-bleed box
//     (sl-inset) takes the line as its margin, a raised one only while it reaches (its width is
//     above 0), else its own padding. A plain one carries on the line of the inset it's in, so only
//     in one: with none around it, it keeps its own page line. The pull's margin is 0 when stopped,
//     so a box that also centres itself by margins (sl-center, a placed box aligned centre, both
//     contradicting sl-bleed) sits at the start there: an accepted limit.
//   Bleed in a document — a document in an inset is padded to the inset line, so it's measured
//     like an inset, by the mount box (a container, sf-bleed-area); a layout that bleeds from it
//     collapses by that box (the collapse layer). The mount box and the document pass a bleed on
//     wherever they are, so a page shown in a side nav takes part.
//   A page in a page frame (data-frame-page, the client's editor/ownParts.ts) bleeds, so where it
//     reaches the frame's edges it has the page margin, as any page; beside something it doesn't reach
//     them (the line is 0), so it has no margins and lines up with its column. The frame's own width
//     limit isn't handed on: each screen sets its own. As wide as what it's in, whatever that is: a page
//     takes no width from its content, so in a box that fits its content (a Cover) it would be 0 wide.
//   Pinned edges — an edge that holds a pinned element has no padding: pinned means flush
//     to that edge; padding there leaves a strip where content scrolls past beside it.
//     Other edges keep their padding; they come after the bar's padding so they win.
//     Nested caveat: docs/design-system/essentials/scroll-areas.md,
//     "Caveat — nested scroll areas", "Theme authors".
//   Pinned corners — a part pinned across and up and down (a table's corner heading) is drawn over
//     the parts pinned one way (slLayout.ts), which scroll under it.

// How wide the gap beside a pinned part is, told to the pinned part alone (--sfx-gap-beside) so
// the theme can cover it while content passes under: the gap stays, and nothing is taken away or
// added, so pinning moves nothing. Only a gap along the way its layout spaces its items (an
// inset's sides are margins; a row of a grid has the grid's gaps, and a grid with pinned headings
// is a table). A layout carries its gap for its children unless it's pinned itself, when it has its
// parent's or none, and so do its own pinned items (it goes in a plain pinned box). A layout's
// content box in the editor (a component's) hands it on to its blocks.
type Way = 'sideways' | 'down'
const GAP_WAYS: Record<(typeof GAP_LAYOUTS)[number], readonly Way[]> = {
	'sl-stack': ['down'],
	'sl-cluster': ['sideways', 'down'],
	'sl-columns': ['sideways', 'down'],
	'sl-row': [],
	'sl-split': ['sideways', 'down'],
	'sl-grid': ['sideways', 'down'],
	'sl-inset': ['down'],
	'sl-cover': ['down'],
}
const gapsGoing = (way: Way) =>
	GAP_LAYOUTS.filter((name) => GAP_WAYS[name].includes(way))
		.map((name) => `.${name}`)
		.join(', ')
const GAPS_SIDEWAYS = gapsGoing('sideways')
const GAPS_DOWN = gapsGoing('down')

// A top-level block that bleeds out of a document in an inset. One class's specificity, as
// sl-bleed has; the collapse layer reads it too.
export const BLEEDS_FROM_DOCUMENT = `:where(${INSET_DOCUMENT}) > .sl-bleed`

// What a bleed doesn't pass through: a centred column, a box that bleeds itself (its children
// are at its edges already), a raised box that isn't an inset (its padding), a layout aligned
// sideways (its items take their content's width), a scroll area (it would clip the box).
export const BLEED_STOPS = `.sl-center, .sl-bleed:not(.sl-inset), ${RAISED}:not(.sl-inset), ${ALIGNED_SIDEWAYS}, .sl-scroll-x, .sl-scroll-y`

// The boxes a bleed passes through: a stack, a layout that collapses (the collapse layer has it
// hand down 0 while side by side), a document and the box it's mounted in, and a component's
// content box, which hands on what its component's box was given.
const COLLAPSING = COLLAPSING_LAYOUTS.map((name) => `.${name}`).join(', ')
const PASSES_BLEED = [
	`.sl-stack:not(${BLEED_STOPS})`,
	`:is(${COLLAPSING})${COLLAPSE_CLASS_SELECTOR}:not(${BLEED_STOPS})`,
	'.page-content',
	DOCUMENT,
	'[data-node-view-content]',
].join(', ')
const WIDTH = 'var(--sfx-bleed-width)'
const LINE = 'var(--sfx-bleed-line)'

// An inset that holds a box bleeding from deeper than its own children measures itself: a
// container, as a collapse host is, and never one sized by its content (it would be 0 wide).
// On app screens too, unlike a collapse host, so nothing inside a row, a table cell or a layout
// aligned sideways measures: there a box that would bleed stays as it was, which is safe where
// a 0-wide card isn't. A popover is laid out on its own, so what's in one doesn't make the inset
// around it one. A document's blocks are measured by its mount box instead.
const DEEP_BLEED = '> :not(.page-content) .sl-bleed'
const MEASURED_INSET = `.sl-inset:where(:not(${SIZED_BY_CONTENT_SELECTOR}, ${IN_BOX_SIZED_BY_CONTENT}, ${PLACED_SIDEWAYS}))`
const MEASURED_INSETS = [
	`${MEASURED_INSET}:where(:not([popover] *)):has(${DEEP_BLEED}:not([popover] *))`,
	`[popover] ${MEASURED_INSET}:has(${DEEP_BLEED})`,
].join(', ')

// Where the bleed is measured: what's in a measured inset, and a document in an inset.
const MEASURED_LINE = `max(var(--sfx-inset-margin, var(--sf-spacing_page)), (100cqi - var(--sfx-inset-width, 100cqi)) / 2)`

// A box that pulls: a child of a box a bleed passes through (or of a layout that collapses,
// which hands down 0 while side by side).
const PULLS = `:where(.sl-stack, ${COLLAPSING}, ${DOCUMENT}) > .sl-bleed`

// While it reaches, a raised full-bleed box's margin is the line, else its own padding: the
// width is above 0 exactly when it reaches, and CSS has no "if", so a step made of min/max.
const RAISED_MARGIN = `max(${LINE}, min(var(--sf-padding, 0px), (0.01px - min(${WIDTH}, 0.01px)) * 100000000))`

export const SL_COMBINED = `@property --sfx-bleed-width {
	syntax: '<length>';
	inherits: true;
	initial-value: 0px;
}
@property --sfx-bleed-line {
	syntax: '<length>';
	inherits: true;
	initial-value: 0px;
}

@layer sl-layout {
	.sl-cluster.sl-scroll-x { flex-wrap: nowrap; }
	.sl-cluster.sl-squeeze { flex-wrap: nowrap; }
	${forBlocks('.sl-cluster.sl-scroll-x > *')} { flex-shrink: 0; }
	${forBlocks('.sl-inset > .sl-bleed')} { grid-column: full; }
	${forBlocks('.sl-inset > .sl-bleed.sl-inset')} { --sfx-inset-margin: inherit; --sfx-inset-width: inherit; }
	${INSET_DOCUMENT_MOUNT} { container: sf-bleed-area / inline-size; }
	${MEASURED_INSETS} { container-type: inline-size; }
	:where(:not(${PASSES_BLEED}, ${MEASURED_INSETS})) > * { --sfx-bleed-width: 0px; --sfx-bleed-line: 0px; }
	:where(${MEASURED_INSETS}) > *, :where(${INSET_DOCUMENT}) { --sfx-bleed-width: 100cqi; --sfx-bleed-line: ${MEASURED_LINE}; }
	:where(${COLLAPSING}) { --sfx-bleed-min: auto; }
	:where(.sl-inset, ${DOCUMENT}) { --sfx-bleed-min: initial; }
	${forBlocks(PULLS)} { margin-inline: min(0px, (100% - ${WIDTH}) / 2); min-width: var(--sfx-bleed-min, ${WIDTH}); }
	${forBlocks(`${PULLS}.sl-inset-line`)} { padding-inline: max(${LINE_MARGIN}, ${LINE}); }
	${forBlocks(`:where(.sl-inset) ${PULLS}.sl-inset`)} { --sfx-inset-margin: inherit; --sfx-inset-width: inherit; }
	${forBlocks(`${PULLS}${RAISED}.sl-inset`)} { --sfx-inset-margin: ${RAISED_MARGIN}; --sfx-inset-width: ${NO_WIDTH_LIMIT}; }
	[data-frame-page] { inline-size: 100%; --sfx-inset-margin: min(${LINE}, var(--sf-spacing_page)); --sfx-inset-width: initial; }
	.sl-scroll-x:has(.sl-pin-left) { padding-left: 0; }
	.sl-scroll-x:has(.sl-pin-right) { padding-right: 0; }
	.sl-scroll-y:has(.sl-pin-top) { padding-top: 0; }
	.sl-scroll-y:has(.sl-pin-bottom) { padding-bottom: 0; }
	:is(.sl-pin-top, .sl-pin-bottom):is(.sl-pin-left, .sl-pin-right) { z-index: 4; }
	:is(${GAPS_SIDEWAYS}, ${GAPS_DOWN}):not(.sl-pin-top, .sl-pin-right, .sl-pin-bottom, .sl-pin-left) { --sfx-gap-beside: ${LAYOUT_GAP}; }
	:is(${GAPS_SIDEWAYS}, ${GAPS_DOWN}) > [data-node-view-content] { --sfx-gap-beside: inherit; }
	${forBlocks(`:is(${GAPS_SIDEWAYS}) > :is(.sl-pin-left, .sl-pin-right)`)}, ${forBlocks(`:is(${GAPS_DOWN}) > :is(.sl-pin-top, .sl-pin-bottom)`)} { --sfx-gap-beside: inherit; }
}
`
