// The page's starting point before any theme applies: browser differences evened out and
// element defaults cleared, so the theme's rules decide how things look. Fixed CSS, the
// same under every theme, never stored in the DB. Lowest cascade priority (reset is the
// first layer declared).
import { CHANNELS } from '@sitefreq/design-system/layouts'
import { CLASS_FAMILIES } from '@sitefreq/design-system/tokens'
import { IN_BOX_SIZED_BY_CONTENT, PLACED_SIDEWAYS, SIZED_BY_CONTENT_SELECTOR } from './slLayout.js'

// The spec's parts a theme sets on a box for that box alone, so nothing inside takes them on.
// Registered as not passing down; a box's decorations take them (generateCss.ts, emitThemeReset).
// The line's width and gap (docs/design-system/themes/README.md, "Parts the app reads").
const LINE_PARTS = ['--sfx-line-width', '--sfx-line-gap']

// The focus ring's alpha, set by a look that shows focus another way
// (docs/design-system/themes/README.md, "Parts the app reads").
const RING_PARTS = ['--sfx-ring-alpha']

// A shadow's colour and its alpha, set by the shadow colour and alpha classes
// (docs/design-system/essentials/corners-lines-shadows.md, "Shadows").
const SHADOW_PARTS = [
	CLASS_FAMILIES.colour.classes.shadow.pairProperty,
	CLASS_FAMILIES.seeThrough.classes.shadow.pairProperty,
]

// How wide the gap beside a pinned part is, for the theme to cover it while content passes under
// (docs/design-system/essentials/scroll-areas.md, "Layout guarantee").
const PINNED_PARTS = ['--sfx-gap-beside']

export const SPEC_PARTS_KEPT_BY_THEIR_BOX = [
	...CHANNELS,
	...LINE_PARTS,
	...RING_PARTS,
	...SHADOW_PARTS,
	...PINNED_PARTS,
]

// Typeless and with no starting value, so a reader's own default still applies when it's unset.
const notInherited = (names: readonly string[]) =>
	names
		.map(
			(name) => `@property ${name} {
	syntax: '*';
	inherits: false;
}`,
		)
		.join('\n')

// Where a box's width comes from what's in it, so a code block has no width to scroll in.
const CODE_WRAPS_IN = `${SIZED_BY_CONTENT_SELECTOR}, ${IN_BOX_SIZED_BY_CONTENT}, ${PLACED_SIDEWAYS}, :is(${PLACED_SIDEWAYS}) *`

export const RESET = `/* Spacing classes (sf-gap-*, sf-padding-*, sf-size-*, a surface's own
   padding) apply to the element that wears them: nothing inside takes them on. Every reader gives
   its own default, or none where an unset value already means "no spacing". */
${notInherited(CHANNELS)}

/* The line's width and gap likewise: a targeted or selected box doesn't change the lines inside it. */
${notInherited(LINE_PARTS)}

/* The ring likewise: a box shown without it doesn't take it off what's inside. */
${notInherited(RING_PARTS)}

/* A shadow's colour likewise: a box inside one with a coloured shadow keeps its own. */
${notInherited(SHADOW_PARTS)}

/* The gap beside a pinned part likewise: only the pinned part itself is told it. */
${notInherited(PINNED_PARTS)}

@layer reset {
	/* Width includes padding and border. A border shows by giving it a width. */
	*,
	::before,
	::after {
		box-sizing: border-box;
		border-width: 0;
		border-style: solid;
		border-color: rgb(var(--sf-border_color) / var(--sf-border_alpha));
	}

	html {
		line-height: 1.5;
		-webkit-text-size-adjust: 100%;
		tab-size: 4;
		-webkit-tap-highlight-color: transparent;
	}

	body {
		margin: 0;
		text-rendering: optimizeLegibility;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
	}

	/* Elements start without the browser's spacing, sizes and markers: a heading is sized
	   by the classes it wears, a list shows markers where the theme or content gives them. */
	blockquote,
	dl,
	dd,
	h1,
	h2,
	h3,
	h4,
	h5,
	h6,
	hr,
	figure,
	p,
	pre {
		margin: 0;
	}
	h1,
	h2,
	h3,
	h4,
	h5,
	h6 {
		font-size: inherit;
		font-weight: inherit;
	}
	ol,
	ul,
	menu {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	fieldset {
		margin: 0;
		padding: 0;
	}
	legend,
	dialog {
		padding: 0;
	}
	hr {
		height: 0;
		color: inherit;
		border-top-width: 1px;
	}
	a {
		color: inherit;
		text-decoration: inherit;
	}
	b,
	strong {
		font-weight: bolder;
	}
	abbr:where([title]) {
		text-decoration: underline dotted;
	}
	code,
	kbd,
	samp,
	pre {
		font-family: var(--sf-font-mono, ui-monospace, monospace);
		font-size: 1em;
	}
	/* Code in a code block is in the block's font, which a theme may set. */
	pre.sf code {
		font-family: inherit;
	}
	small {
		font-size: 80%;
	}
	sub,
	sup {
		font-size: 75%;
		line-height: 0;
		position: relative;
		vertical-align: baseline;
	}
	sub {
		bottom: -0.25em;
	}
	sup {
		top: -0.5em;
	}
	/* Each cell is a box of its own, so a pinned cell's shadow and background draw whole; the line
	   under a row is the cells' own (sfFixed.ts). */
	table {
		text-indent: 0;
		border-color: inherit;
		border-collapse: separate;
		border-spacing: 0;
	}

	/* Form controls take the text around them; buttons start without the browser's chrome. */
	button,
	input,
	optgroup,
	select,
	textarea {
		font: inherit;
		letter-spacing: inherit;
		color: inherit;
		margin: 0;
		padding: 0;
	}
	button,
	select {
		text-transform: none;
	}
	button,
	input:where([type="button"], [type="reset"], [type="submit"]) {
		-webkit-appearance: button;
		background-color: transparent;
		background-image: none;
	}
	button,
	[role="button"] {
		cursor: pointer;
	}
	:disabled {
		cursor: default;
	}
	textarea {
		resize: vertical;
	}
	progress {
		vertical-align: baseline;
	}
	::-webkit-inner-spin-button,
	::-webkit-outer-spin-button {
		height: auto;
	}
	[type="search"] {
		-webkit-appearance: textfield;
		outline-offset: -2px;
	}
	::-webkit-search-decoration {
		-webkit-appearance: none;
	}
	::-webkit-file-upload-button {
		-webkit-appearance: button;
		font: inherit;
	}
	:-moz-focusring {
		outline: auto;
	}
	:-moz-ui-invalid {
		box-shadow: none;
	}
	summary {
		display: list-item;
	}

	/* Code keeps its lines: one that doesn't fit scrolls inside its block. Its length isn't asked for
	   as width (contain), or a box around the block, such as a card in a split, would grow to it and
	   push the page sideways. In a box as wide as what's in it (a table's cell) the block would be
	   0 wide, so there its lines wrap. A popover isn't laid out by the boxes round it. */
	pre {
		contain: inline-size;
	}
	pre > code {
		display: block;
		overflow-x: auto;
	}
	pre:is(${CODE_WRAPS_IN}):not([popover] *) {
		contain: none;
		white-space: pre-wrap;
	}

	/* Images and embeds sit on their own line and never overflow their container. */
	img,
	svg,
	video,
	canvas,
	audio,
	iframe,
	embed,
	object {
		display: block;
		vertical-align: middle;
	}
	img,
	video {
		max-width: 100%;
		height: auto;
	}

	[hidden]:where(:not([hidden="until-found"])) {
		display: none;
	}

	/* A popover opens in the top layer but still belongs to the page: its text colour comes
	   from where it sits, not the browser's CanvasText. */
	[popover] {
		color: inherit;
	}

	/* Compact units and marks are inline boxes, so their padding and size apply on a <span>. */
	.sf-chip,
	.sf-tag,
	.sf-status,
	.sf-counter,
	.sf-badge {
		display: inline-block;
	}

	/* A menu row is a box, so its padding applies on a <label>. */
	.sf-menu-item {
		display: block;
	}

	/* A badge is the size the theme gives it: a row short of room cuts something else short
	   rather than squash a dot to an oval (it has no content to hold it open, as a count has). */
	.sf-badge {
		flex-shrink: 0;
	}

	/* A floating mark or count (placed with sl-over) never takes a press meant for the element
	   under it. */
	:is(.sf-badge, .sf-counter).sf-is-overlay {
		pointer-events: none;
	}

	/* sf-swatch structural — display enables width/height on the marker;
	   background-clip guards padded-frame themes so bg doesn't bleed into the border. */
	.sf-swatch {
		display: inline-block;
		background-clip: padding-box;
	}

	/* Native <select>.sf-field: strip UA appearance so the custom chevron renders,
	   align cursor across browsers (Firefox: pointer, Chrome: default). */
	select.sf-field {
		appearance: none;
		cursor: pointer;
	}
}`
