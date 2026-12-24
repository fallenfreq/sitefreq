// The docs' glossary: each word a reader of the docs might not know, defined once. `pnpm
// docs:lists` makes docs/glossary.md from it; pages link a word's first use in each section to its
// entry (docs/README.md, "The glossary").
import { TOKEN_LIST, type RangeName } from './tokens.ts'
import { VOCABULARY } from './vocabulary.ts'

// Where a term belongs: the spec every theme shares, CSS's own (or the web's), the root theme's,
// or the editor's. The glossary page groups its entries by it.
export const TERM_KINDS = ['spec', 'css', 'root-theme', 'editor'] as const
export type TermKind = (typeof TERM_KINDS)[number]

// A definition is written once: here, or the meaning a class or a token range already has in its
// data, which the entry shows.
export type Definition = string | { readonly class: string } | { readonly range: RangeName }

// Where to read more: a section of the docs, cited as docs/README.md, "Citing a doc" says, or a
// page outside them.
export type More =
	| { readonly doc: string; readonly section: string }
	| { readonly url: `https://${string}`; readonly title: string }

export interface Term {
	readonly name: string
	readonly kind: TermKind
	// Written for everyone who uses the docs: a first sentence anyone can follow, then what someone
	// working with it needs exactly, then the CSS or UI name to look it up by. Plain text, no
	// Markdown but code marks.
	readonly definition: Definition
	// The words a page uses for it, lower case unless the word never is, each form spelled out.
	readonly forms: readonly string[]
	// Whether the docs' lint rule checks each section links its first use: only a word with one
	// meaning in the docs. An everyday word that keeps others is linked by hand.
	readonly checked: boolean
	readonly more?: readonly More[]
	// Other entries it's told apart from.
	readonly see?: readonly string[]
}

const doc = (path: string, section: string): More => ({ doc: path, section })
const mdn = (path: string, title: string): More => ({
	url: `https://developer.mozilla.org/en-US/docs/${path}`,
	title: `MDN, "${title}"`,
})

export const GLOSSARY: readonly Term[] = [
	// The spec: tokens and custom properties
	{
		name: 'Token',
		kind: 'spec',
		definition:
			"A named value a theme sets, such as a colour or a size, which classes read instead of a fixed value. Change the token and everything using it changes. In CSS it's a custom property whose name starts `--sf-`.",
		forms: ['token', 'tokens'],
		checked: true,
		more: [doc('docs/design-system/essentials/naming.md', 'How classes and tokens are named')],
	},
	{
		name: 'Range token',
		kind: 'spec',
		definition:
			"A token that comes as a fixed set of scale steps, such as text sizes from xs to 9xl. The steps are the same in every theme; a theme sets each one's value. Its name ends in its step after a hyphen (`--sf-text-xl`).",
		forms: ['range token', 'range tokens'],
		checked: true,
		more: [doc('docs/design-system/essentials/naming.md', 'How classes and tokens are named')],
	},
	{
		name: 'Scale step',
		kind: 'spec',
		definition:
			"One value in an ordered set of names or numbers: a range token's (xs, sm, md; 1 to 9) or a class family's (`sf-depth-0` to `sf-depth-3`).",
		forms: ['scale step', 'scale steps'],
		checked: true,
		more: [doc('docs/design-system/essentials/naming.md', 'Naming convention')],
	},
	{
		name: 'Semantic token',
		kind: 'spec',
		definition:
			"A single token with a meaning in its name, such as the colour text is drawn in or the page's width. Its name joins words with underscores (`--sf-fg_primary`), but for `--sf-shadow-opacity`.",
		forms: ['semantic token', 'semantic tokens'],
		checked: true,
		more: [doc('docs/design-system/essentials/naming.md', 'How classes and tokens are named')],
	},
	{
		name: 'Alpha',
		kind: 'spec',
		definition: { range: 'alpha' },
		forms: ['alpha'],
		checked: true,
		more: [doc('docs/design-system/essentials/colour.md', 'Colours and alpha')],
		see: ['Opacity'],
	},
	{
		name: 'Opacity',
		kind: 'spec',
		definition: { range: 'opacity' },
		forms: ['opacity'],
		checked: true,
		see: ['Alpha'],
	},
	{
		name: 'Layout channel',
		kind: 'spec',
		definition:
			"A custom property a spacing class sets for a layout to read: `sf-gap-md` sets the gap that `sl-stack` spaces its blocks by. It applies to the element wearing the class only, never to what's inside it.",
		forms: ['layout channel', 'layout channels'],
		checked: true,
		more: [doc('docs/design-system/essentials/spacing.md', 'Layout channels')],
	},
	{
		name: 'Pair property',
		kind: 'spec',
		definition:
			'The custom property through which two classes make one colour together: `sf-bg-primary-5` picks the colour, and `sf-bg-alpha-3` how strongly it shows.',
		forms: ['pair property', 'pair properties'],
		checked: true,
		more: [doc('docs/design-system/essentials/colour.md', 'Pair properties')],
	},

	// The spec: colour
	{
		name: 'Fill',
		kind: 'spec',
		definition:
			"The colour a coloured box is painted with, such as a loud button, a tint or an avatar. It stays bright, so a thin line in it may not show: that's the ink's job.",
		forms: ['fill', 'fills'],
		checked: false,
		more: [doc('docs/design-system/essentials/colour.md', 'Fill and ink')],
		see: ['Ink'],
	},
	{
		name: 'Ink',
		kind: 'spec',
		definition:
			"A colour's version for lines and marks on the page, such as the line round a field, a tick or a coloured icon. It stands out from the page enough to be seen (3:1, WCAG 1.4.11).",
		forms: ['ink', 'inks'],
		checked: true,
		more: [doc('docs/design-system/essentials/colour.md', 'Fill and ink')],
		see: ['Fill'],
	},
	{
		name: 'Colour role',
		kind: 'spec',
		definition:
			"A colour with a meaning: primary (the brand), danger, warning, success or info. A class names the role, and the theme picks its colour. Material's name.",
		forms: ['colour role', 'colour roles'],
		checked: true,
		more: [doc('docs/design-system/essentials/boxes.md', 'Variants')],
	},
	{
		name: 'Accent',
		kind: 'spec',
		definition:
			"The colour of what is acted on or picked out: links, what a person has picked (current, selected) and what the site promotes (featured), beside the brand, which says whose site it is. The theme draws those in it; unset, it's the brand. Primer's, Apple's and Radix's name.",
		forms: ['accent', 'accents'],
		checked: false,
		more: [doc('docs/design-system/essentials/colour.md', 'The brand and the accent')],
		see: ['Colour role'],
	},

	// The spec: classes
	{
		name: 'Vocabulary',
		kind: 'spec',
		definition:
			'The classes the system knows, which pages, themes and components all use. It stays small: a class joins only if its meaning holds under any theme.',
		forms: ['vocabulary'],
		checked: true,
		more: [doc('docs/design-system/changing-the-vocabulary.md', 'Vocabulary governance')],
	},
	{
		name: 'Bundle',
		kind: 'spec',
		definition:
			"A class that sets several looks together for one meaning, such as a depth or a heading's prominence. Which CSS properties it sets is the theme's choice.",
		forms: ['bundle', 'bundles'],
		checked: true,
		more: [doc('docs/design-system/essentials/boxes.md', 'Depth, loudness, size and variants')],
	},
	{
		name: 'Depth',
		kind: 'spec',
		definition:
			'How far above the page a box seems, from 0 (flat on the page) to 3 (above everything, like a modal). The theme shows it its own way: by shade, shadow or edge. Material calls it elevation.',
		forms: ['depth', 'depths'],
		checked: false,
		more: [doc('docs/design-system/essentials/boxes.md', 'Depth')],
	},
	{
		name: 'Surface',
		kind: 'spec',
		definition:
			"A box with a depth, such as the page, a card or a toolbar, and the neutral shades such boxes are painted from (`--sf-surface-*`). Material's name.",
		forms: ['surface', 'surfaces'],
		checked: false,
		more: [doc('docs/design-system/essentials/boxes.md', 'Depth')],
	},
	{
		name: 'Loudness',
		kind: 'spec',
		definition:
			"How much attention a block asks for, from 1 (quiet, like a footnote) to 3 (loud, like a screen's main action), the same on every page. The theme decides how each level looks. Material calls it emphasis.",
		forms: ['loudness', 'loud', 'quiet'],
		checked: true,
		more: [doc('docs/design-system/essentials/boxes.md', 'Loudness')],
	},
	{
		name: 'Variant',
		kind: 'spec',
		definition:
			'A class saying what role an element plays (danger, featured, success), which the theme shows in its own way; never a way to make something louder.',
		forms: ['variant', 'variants'],
		checked: false,
		more: [doc('docs/design-system/essentials/boxes.md', 'Variants')],
	},
	{
		name: 'Element marker',
		kind: 'spec',
		definition:
			'A class naming a kind of thing HTML has no element for, such as a chip or a tag, so a theme can style it as it styles a button.',
		forms: ['element marker', 'element markers'],
		checked: true,
		more: [doc('docs/design-system/components/element-markers.md', 'Element markers')],
	},
	{
		name: 'Base style',
		kind: 'spec',
		definition:
			"The look a theme gives an element wearing `sf`, before any other class: a button's, a field's. Classes on the element build on it.",
		forms: ['base style', 'base styles'],
		checked: true,
		more: [doc('docs/design-system/components/element-markers.md', 'Element markers')],
	},
	{
		name: 'Context class',
		kind: 'spec',
		definition:
			"A class saying what situation an element is in, such as touching the screen's edge or loading (`sf-is-*`). Code adds it while it's true, or the author writes it where it's a plain fact.",
		forms: ['context class', 'context classes'],
		checked: true,
		more: [doc('docs/design-system/essentials/context-and-states.md', 'Context classes')],
		see: ['State class'],
	},
	{
		name: 'State class',
		kind: 'spec',
		definition:
			'A class saying how a person can use an element or is using it, such as hovering, pressing or having it selected (`sf-on-*`). It shows over a context class.',
		forms: ['state class', 'state classes'],
		checked: true,
		more: [doc('docs/design-system/essentials/context-and-states.md', 'State classes')],
		see: ['Context class'],
	},
	{
		name: 'Selected',
		kind: 'spec',
		definition: { class: 'sf-on-selected' },
		forms: ['selected'],
		checked: false,
		see: ['Targeted', 'Current'],
	},
	{
		name: 'Targeted',
		kind: 'spec',
		definition: { class: 'sf-on-targeted' },
		forms: ['targeted'],
		checked: true,
		see: ['Selected', 'Current'],
	},
	{
		name: 'Current',
		kind: 'spec',
		definition: { class: 'sf-on-current' },
		forms: ['current'],
		checked: false,
		see: ['Selected', 'Targeted'],
	},

	// The spec: layout
	{
		name: 'Breakpoint',
		kind: 'spec',
		definition:
			"One of the site's widths (xs, sm, md) at which a layout stacks its items, or an element hides or shows. They're the same under every theme.",
		forms: ['breakpoint', 'breakpoints'],
		checked: true,
		more: [doc('docs/design-system/essentials/responsive.md', 'Responsive layouts')],
	},
	{
		name: 'Collapse',
		kind: 'spec',
		definition:
			'A layout stacking its items into one column when its space is at or below a breakpoint.',
		forms: ['collapse', 'collapses', 'collapsing'],
		checked: true,
		more: [doc('docs/design-system/essentials/responsive.md', 'Responsive layouts')],
	},
	{
		name: 'Inset',
		kind: 'spec',
		definition: { class: 'sl-inset' },
		forms: ['inset', 'insets'],
		checked: true,
		more: [
			doc(
				'docs/design-system/essentials/side-margins.md',
				'Side margins and full-width boxes',
			),
		],
	},
	{
		name: 'Inset line',
		kind: 'spec',
		definition:
			"Where an inset's content starts: the inner edge of its side margins. `sl-inset-line` puts a box's content back on it.",
		forms: ['inset line'],
		checked: true,
		more: [
			doc(
				'docs/design-system/essentials/side-margins.md',
				'Side margins and full-width boxes',
			),
		],
	},
	{
		name: 'Bleed',
		kind: 'spec',
		definition: { class: 'sl-bleed' },
		forms: ['bleed', 'bleeds', 'bleeding'],
		checked: true,
		more: [
			doc(
				'docs/design-system/essentials/side-margins.md',
				'Side margins and full-width boxes',
			),
		],
	},
	{
		name: 'Full-bleed box',
		kind: 'spec',
		definition:
			'A box running to both sides of the screen, such as a coloured section across a page.',
		forms: ['full-bleed box', 'full-bleed boxes'],
		checked: true,
		more: [
			doc(
				'docs/design-system/essentials/side-margins.md',
				'Side margins and full-width boxes',
			),
		],
	},
	{
		name: 'Measure',
		kind: 'spec',
		definition:
			"The longest a line of text gets in a reading column, 65 characters' width unless set: the typographer's word for a line's length.",
		forms: ['measure'],
		checked: true,
		more: [doc('docs/design-system/essentials/layout.md', 'Layout primitives')],
	},
	{
		name: 'Flow container',
		kind: 'spec',
		definition:
			"A box whose blocks get the theme's space between them, such as the page, a quote or a list item. A box with a layout that spaces its items with a gap spaces its blocks by that gap instead. After Andy Bell's flow utility.",
		forms: ['flow container', 'flow containers'],
		checked: true,
		more: [doc('docs/design-system/essentials/page-format.md', 'Space between blocks')],
	},
	{
		name: 'Scroll area',
		kind: 'spec',
		definition:
			'A box whose content scrolls inside it, sideways or up and down (`sl-scroll-x`, `sl-scroll-y`).',
		forms: ['scroll area', 'scroll areas'],
		checked: true,
		more: [doc('docs/design-system/essentials/scroll-areas.md', 'Scrolling and pinned bars')],
	},
	{
		name: 'Pinned',
		kind: 'spec',
		definition:
			"Kept at its scroll area's edge while content scrolls under it (`sl-pin-*`), like a table's header row.",
		forms: ['pinned'],
		checked: true,
		more: [doc('docs/design-system/essentials/scroll-areas.md', 'Scrolling and pinned bars')],
		see: ['Stuck'],
	},
	{
		name: 'Stuck',
		kind: 'spec',
		definition:
			"Pinned and at the edge right now, with content passing under it (`sf-is-sticky`): CSS's own word for it.",
		forms: ['stuck'],
		checked: true,
		more: [doc('docs/design-system/essentials/context-and-states.md', 'Context classes')],
		see: ['Pinned'],
	},
	{
		name: 'Placed box',
		kind: 'spec',
		definition:
			"A box set over another with `sl-over`, such as a badge on a card's corner. It isn't spaced or counted as a block.",
		forms: ['placed box', 'placed boxes'],
		checked: true,
		more: [doc('docs/design-system/essentials/placing-over.md', 'Placing a box over another')],
	},
	{
		name: 'Overlay',
		kind: 'spec',
		definition: { class: 'sf-is-overlay' },
		forms: ['overlay', 'overlays'],
		checked: true,
	},
	{
		name: 'Overhang',
		kind: 'spec',
		definition:
			"How far a floating badge or counter sticks out past the corner of the box it's on. The theme sets it.",
		forms: ['overhang'],
		checked: true,
		more: [doc('docs/design-system/essentials/placing-over.md', 'Placing a box over another')],
	},
	{
		name: 'Badge',
		kind: 'spec',
		definition: { class: 'sf-badge' },
		forms: ['badge', 'badges'],
		checked: true,
		see: ['Counter'],
	},
	{
		name: 'Counter',
		kind: 'spec',
		definition: { class: 'sf-counter' },
		forms: ['counter', 'counters'],
		checked: true,
		see: ['Badge'],
	},

	// The spec: pages, blocks and themes
	{
		name: 'Block',
		kind: 'spec',
		definition: 'One piece of a page: a paragraph, a heading, a picture, a card.',
		forms: ['block', 'blocks'],
		checked: false,
	},
	{
		name: 'Component block',
		kind: 'spec',
		definition:
			"A block drawn by a component, such as a Card or Columns, rather than a plain HTML element. It's two boxes: its own, and one inside that its blocks go in.",
		forms: ['component block', 'component blocks'],
		checked: true,
		more: [doc('docs/design-system/components/README.md', 'Components')],
	},
	{
		name: 'Text style',
		kind: 'spec',
		definition:
			"One of the looks text can take from the theme: its colour, font, size, line height or letter spacing, written on a span. TipTap's name.",
		forms: ['text style', 'text styles'],
		checked: true,
		more: [doc('docs/design-system/essentials/page-format.md', 'Text styles')],
	},
	{
		name: 'Inline node',
		kind: 'spec',
		definition:
			"A `<span>` the editor keeps as an element of its own, with an id or a class, rather than as styled text. ProseMirror's name.",
		forms: ['inline node', 'inline nodes'],
		checked: true,
		more: [doc('docs/design-system/essentials/page-format.md', 'Text styles')],
	},
	{
		name: 'Problem',
		kind: 'spec',
		definition:
			"Something on a page the editor flags as wrong. The theme draws it (`sf-is-error`). ESLint's name for a rule of this kind.",
		forms: ['problem', 'problems'],
		checked: false,
		more: [doc('docs/design-system/reference/validator-rules.md', 'Validator rules')],
		see: ['Suggestion'],
	},
	{
		name: 'Suggestion',
		kind: 'spec',
		definition:
			"Something on a page the editor suggests changing, though it isn't wrong. The theme draws it (`sf-is-warning`). ESLint's name for a rule of this kind.",
		forms: ['suggestion', 'suggestions'],
		checked: false,
		more: [doc('docs/design-system/reference/validator-rules.md', 'Validator rules')],
		see: ['Problem'],
	},
	{
		name: 'Theme',
		kind: 'spec',
		definition:
			'Token values and rules that decide how the classes look. A theme sets only what it changes.',
		forms: ['theme', 'themes'],
		checked: false,
		more: [doc('docs/design-system/themes/README.md', 'Themes')],
	},
	{
		name: 'Root theme',
		kind: 'spec',
		definition:
			"The theme always active under every other, so whatever a theme doesn't set keeps its value.",
		forms: ['root theme'],
		checked: true,
		more: [doc('docs/design-system/themes/root-theme/README.md', 'Our root theme')],
	},
	{
		name: 'Theme class',
		kind: 'spec',
		definition:
			'The class that turns a theme on for its element and everything inside, usually on `<html>` (`.theme-editorial`).',
		forms: ['theme class'],
		checked: true,
		more: [doc('docs/design-system/themes/README.md', 'Turning a theme on')],
	},
	{
		name: 'Fixed CSS',
		kind: 'spec',
		definition:
			"The system's own CSS, the same under every theme: what the layout classes do, high contrast's rules, the reset. A theme can't change it.",
		forms: ['fixed CSS'],
		checked: true,
		more: [doc('docs/design-system/essentials/layout.md', 'Theme contract')],
	},

	// CSS's own
	{
		name: 'Custom property',
		kind: 'css',
		definition:
			'A named value CSS rules share, written `--name: value` and read with `var(--name)`. Tokens, layout channels and pair properties are all custom properties.',
		forms: ['custom property', 'custom properties'],
		checked: true,
		more: [
			doc('docs/design-system/essentials/naming.md', 'For theme and component authors'),
			mdn('Web/CSS/Using_CSS_custom_properties', 'Using CSS custom properties'),
		],
	},
	{
		name: 'Cascade layer',
		kind: 'css',
		definition:
			"A named tier of CSS rules: a rule in a later tier wins over one in an earlier tier, however exact the earlier one is. The system's tiers run from the reset up to high contrast.",
		forms: ['cascade layer', 'cascade layers'],
		checked: true,
		more: [
			doc('docs/design-system/components/cascade-layers.md', 'Cascade layers'),
			mdn('Web/CSS/@layer', '@layer'),
		],
	},
	{
		name: 'Specificity',
		kind: 'css',
		definition:
			'How exactly a rule picks out an element. Within one cascade layer the more exact rule wins: a rule for "a card that\'s also featured" beats one for any card.',
		forms: ['specificity'],
		checked: true,
		more: [mdn('Web/CSS/Specificity', 'Specificity')],
	},
	{
		name: 'Compound selector',
		kind: 'css',
		definition:
			'The part of a theme\'s rule that picks out an element having all of several things at once, such as "a card that is also featured". It\'s more specific than a rule for a card, or for anything featured, so where they disagree it wins. CSS writes it `.sf-depth-1.sf-variant-featured`.',
		forms: ['compound selector', 'compound selectors'],
		checked: true,
		more: [mdn('Web/CSS/CSS_selectors/Selector_structure', 'Selector structure')],
	},
	{
		name: 'Element selector',
		kind: 'css',
		definition:
			'The part of a rule that names an element by its tag, such as `button` or `table`, so it styles every one. CSS calls it a type selector.',
		forms: ['element selector', 'element selectors'],
		checked: true,
		more: [mdn('Web/CSS/Type_selectors', 'Type selectors')],
	},
	{
		name: 'Combinator',
		kind: 'css',
		definition:
			'The sign in a selector that says how two elements are related: `>` a child, `+` the next sibling, `~` any later sibling.',
		forms: ['combinator', 'combinators'],
		checked: true,
		more: [mdn('Learn_web_development/Core/Styling_basics/Combinators', 'Combinators')],
	},
	{
		name: 'display: contents',
		kind: 'css',
		definition:
			"Makes a box draw nothing of its own, so what's inside it is laid out as if the box weren't there. A layout block's inner box uses it, so its blocks are the layout's own items.",
		forms: [],
		checked: false,
		more: [
			doc('docs/design-system/components/README.md', "A layout's content box draws nothing"),
			mdn('Web/CSS/display', 'display'),
		],
	},
	{
		name: 'Inline style',
		kind: 'css',
		definition:
			"A value written in an element's own `style` attribute, such as `color: red`. It beats every theme rule, so a theme change doesn't reach it.",
		forms: ['inline style', 'inline styles'],
		checked: true,
		more: [
			doc(
				'docs/design-system/essentials/page-format.md',
				'Theme values, or a value of its own',
			),
		],
	},
	{
		name: 'Direct child',
		kind: 'css',
		definition: 'An element straight inside another, with nothing between.',
		forms: ['direct child', 'direct children'],
		checked: true,
	},
	{
		name: 'Out of flow',
		kind: 'css',
		definition:
			"Taken out of the page's normal order, so it pushes nothing aside and nothing makes room for it.",
		forms: ['out of flow', 'out of the flow'],
		checked: true,
		more: [doc('docs/design-system/essentials/placing-over.md', 'Placing a box over another')],
	},
	{
		name: 'Top layer',
		kind: 'css',
		definition:
			'Where the browser draws popovers and dialogs: above the whole page, and outside its layout.',
		forms: ['top layer'],
		checked: true,
		more: [mdn('Glossary/Top_layer', 'Top layer')],
	},
	{
		name: 'Container',
		kind: 'css',
		definition:
			"A box that what's inside it can ask about its width, so a layout stacks when its own space is narrow, not the screen. Only some boxes are containers here.",
		forms: ['container', 'containers'],
		checked: true,
		more: [
			doc('docs/design-system/essentials/responsive.md', 'Which box is the container'),
			mdn('Web/CSS/CSS_containment/Container_queries', 'CSS container queries'),
		],
	},
	{
		name: 'Container query',
		kind: 'css',
		definition:
			"A CSS rule that applies by a container's width rather than the screen's (`@container`).",
		forms: ['container query', 'container queries'],
		checked: true,
		more: [doc('docs/design-system/essentials/responsive.md', 'Responsive layouts')],
	},
	{
		name: 'Aspect ratio',
		kind: 'css',
		definition: "A box's width to its height, such as 16:9 for a video (`sl-aspect-*`).",
		forms: ['aspect ratio', 'aspect ratios'],
		checked: true,
		more: [doc('docs/design-system/essentials/layout.md', "A picture's space before it loads")],
	},
	{
		name: 'Fit',
		kind: 'css',
		definition:
			"How a picture sits in its box: cropped to cover it, whole inside it, stretched to it, or at its own size (`sl-object-*`; CSS's `object-fit`).",
		forms: ['fit'],
		checked: false,
		more: [doc('docs/design-system/essentials/layout.md', "A picture's space before it loads")],
	},
	{
		name: 'High contrast',
		kind: 'css',
		definition:
			"A setting (on Windows) that swaps every colour for the person's own and drops fills and shadows. CSS calls it forced colours.",
		forms: ['high contrast'],
		checked: true,
		more: [doc('docs/design-system/themes/README.md', 'High contrast')],
	},
	{
		name: 'Backplate',
		kind: 'css',
		definition:
			'A block of background colour the browser puts behind text in high contrast, so the text can be read.',
		forms: ['backplate'],
		checked: true,
		more: [doc('docs/design-system/themes/README.md', 'High contrast')],
	},
	{
		name: 'Outline offset',
		kind: 'css',
		definition: "The gap between an outline and the element it's round.",
		forms: ['outline offset'],
		checked: true,
		more: [mdn('Web/CSS/outline-offset', 'outline-offset')],
	},

	// The root theme's own
	{
		name: 'Part',
		kind: 'root-theme',
		definition:
			"A custom property the root theme's rules set for each other to read (`--sfx-*`), such as a line's thickness. Pages and components never set one; a theme built on our root theme does, and the app reads three.",
		forms: ['part', 'parts'],
		checked: false,
		more: [doc('docs/design-system/themes/root-theme/parts.md', "Our root theme's parts")],
	},
	{
		name: 'Bridge',
		kind: 'root-theme',
		definition:
			"A part a depth sets so a later rule can read its value, such as its surface's colour.",
		forms: ['bridge', 'bridges'],
		checked: true,
		more: [doc('docs/design-system/themes/root-theme/parts.md', 'Bridges')],
	},
	{
		name: 'Glow',
		kind: 'root-theme',
		definition:
			'The ring of colour round a box at loudness 2 or 3 that is current or selected, whether or not it has a fill of its own.',
		forms: ['glow'],
		checked: true,
		more: [doc('docs/design-system/themes/root-theme/parts.md', 'Fill parts')],
	},

	// The editor's
	{
		name: 'Attributes panel',
		kind: 'editor',
		definition:
			"The editor's panel listing a block's classes and settings, and why it has a warning.",
		forms: ['Attributes panel'],
		checked: true,
	},
	{
		name: 'Code view',
		kind: 'editor',
		definition: "The editor's view of the page as HTML, which can be edited.",
		forms: ['code view'],
		checked: true,
	},
	{
		name: 'Breadcrumbs',
		kind: 'editor',
		definition:
			"The second row of the editor's top bar, naming the blocks around the cursor; a click on one selects it.",
		forms: ['breadcrumbs'],
		checked: true,
	},
	{
		name: 'Unsaved-changes prompt',
		kind: 'editor',
		definition: 'The question asked before leaving a page with changes not saved.',
		forms: ['unsaved-changes prompt'],
		checked: true,
	},
	{
		name: 'Tools',
		kind: 'editor',
		definition:
			"The editor's controls that set classes on a block or on its text: the colours, Corners and the text styles.",
		forms: ['tools'],
		checked: false,
	},
	{
		name: 'Node view',
		kind: 'editor',
		definition: "A block the editor draws with a Vue component. TipTap's name.",
		forms: ['node view', 'node views'],
		checked: true,
		more: [doc('docs/design-system/components/README.md', 'Components')],
	},
]

// A term's definition: its own, or the meaning its data keeps, after the class's or range's name,
// as the meaning is written for its line in a list; undefined if the data hasn't it. Code is in
// backticks, the one mark a definition has.
export function definitionOf({ definition }: Term): string | undefined {
	if (typeof definition === 'string') return definition
	const name = 'class' in definition ? definition.class : `--sf-${definition.range}-*`
	const meaning =
		'class' in definition
			? VOCABULARY.find((entry) => entry.name === name)?.description
			: TOKEN_LIST.find((entry) => entry.name === name)?.description
	return meaning && `\`${name}\`: ${meaning}.`
}
