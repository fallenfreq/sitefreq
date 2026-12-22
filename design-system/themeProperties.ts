// The CSS properties a theme may set, and on what (docs/design-system/themes/README.md, "What a
// theme may write"), and the parts every theme shares. Every property in the browsers' data (MDN's,
// which the validator's CSS reader carries too) is either out by rule or in exactly one family
// below; the design system's tests hold both ways, so a property new to CSS waits to be sorted
// rather than slipping in or out.
import cssProperties from 'mdn-data/css/properties.json' with { type: 'json' }
import type { PSEUDO_ELEMENTS_WITH_A_THEME_LOOK } from './elements.ts'
import { CHANNELS } from './layouts.ts'
import {
	CLASS_FAMILIES,
	findToken,
	PAIR_PROPERTIES,
	TOKEN_KIND_TYPES,
	TOKENS_IN_FULL,
} from './tokens.ts'

export type CssPropertyName = keyof typeof cssProperties

// Where a theme may set a property:
// - anyRule: a look, on any rule;
// - ownContent: arranges or sizes a box's own content, so only on a box that holds no blocks, or
//   on the theme's own ::before and ::after;
// - decorations: places a box, so only on the theme's own ::before and ::after;
// - never.
export const THEME_PROPERTY_PLACES = ['anyRule', 'ownContent', 'decorations'] as const
export const PROPERTY_PLACES = [...THEME_PROPERTY_PLACES, 'never'] as const

// The theme's own decorations: a field's hint text (`::placeholder`) is the field's, which a theme
// only styles.
export const THEMES_OWN_DECORATIONS = [
	'before',
	'after',
] as const satisfies readonly (typeof PSEUDO_ELEMENTS_WITH_A_THEME_LOOK)[number][]
export type PropertyPlace = (typeof PROPERTY_PLACES)[number]

export interface PropertyFamily {
	place: PropertyPlace
	// What the family is, and for one a theme can't set everywhere, why: plain text for the
	// design system's pages.
	description: string
	properties: readonly CssPropertyName[]
}

export const PROPERTY_FAMILIES = {
	colour: {
		place: 'anyRule',
		description:
			'How a box and its words are coloured, and how they blend with what is behind them',
		properties: [
			'accent-color',
			'caret-color',
			'color',
			'color-scheme',
			'isolation',
			'mix-blend-mode',
			'opacity',
			'scrollbar-color',
		],
	},
	backgrounds: {
		place: 'anyRule',
		description: "A box's background",
		properties: [
			'background-attachment',
			'background-blend-mode',
			'background-clip',
			'background-color',
			'background-image',
			'background-origin',
			'background-position',
			'background-position-x',
			'background-position-y',
			'background-repeat',
			'background-size',
		],
	},
	borders: {
		place: 'anyRule',
		description:
			"A box's border and corners, and how they draw on each line of a box that wraps",
		properties: [
			'border-block-end-color',
			'border-block-end-style',
			'border-block-end-width',
			'border-block-start-color',
			'border-block-start-style',
			'border-block-start-width',
			'border-bottom-color',
			'border-bottom-left-radius',
			'border-bottom-right-radius',
			'border-bottom-style',
			'border-bottom-width',
			'border-end-end-radius',
			'border-end-start-radius',
			'border-image-outset',
			'border-image-repeat',
			'border-image-slice',
			'border-image-source',
			'border-image-width',
			'border-inline-end-color',
			'border-inline-end-style',
			'border-inline-end-width',
			'border-inline-start-color',
			'border-inline-start-style',
			'border-inline-start-width',
			'border-left-color',
			'border-left-style',
			'border-left-width',
			'border-right-color',
			'border-right-style',
			'border-right-width',
			'border-shape',
			'border-start-end-radius',
			'border-start-start-radius',
			'border-top-color',
			'border-top-left-radius',
			'border-top-right-radius',
			'border-top-style',
			'border-top-width',
			'box-decoration-break',
			'corner-bottom-left-shape',
			'corner-bottom-right-shape',
			'corner-end-end-shape',
			'corner-end-start-shape',
			'corner-start-end-shape',
			'corner-start-start-shape',
			'corner-top-left-shape',
			'corner-top-right-shape',
		],
	},
	outlinesAndShadows: {
		place: 'anyRule',
		description: 'Outlines and shadows',
		properties: [
			'box-shadow',
			'outline-color',
			'outline-offset',
			'outline-style',
			'outline-width',
		],
	},
	padding: {
		place: 'anyRule',
		description: "A box's own padding, which is part of its look",
		properties: [
			'padding-block-end',
			'padding-block-start',
			'padding-bottom',
			'padding-inline-end',
			'padding-inline-start',
			'padding-left',
			'padding-right',
			'padding-top',
		],
	},
	text: {
		place: 'anyRule',
		description:
			'How words look and wrap: their font, size, spacing, alignment and decoration, and list markers',
		properties: [
			'font-family',
			'font-feature-settings',
			'font-kerning',
			'font-language-override',
			'font-optical-sizing',
			'font-palette',
			'font-size',
			'font-size-adjust',
			'font-style',
			'font-synthesis',
			'font-synthesis-position',
			'font-synthesis-small-caps',
			'font-synthesis-style',
			'font-synthesis-weight',
			'font-variant',
			'font-variant-alternates',
			'font-variant-caps',
			'font-variant-east-asian',
			'font-variant-emoji',
			'font-variant-ligatures',
			'font-variant-numeric',
			'font-variant-position',
			'font-variation-settings',
			'font-weight',
			'font-width',
			'hanging-punctuation',
			'hyphenate-character',
			'hyphenate-limit-chars',
			'hyphens',
			'initial-letter',
			'initial-letter-align',
			'letter-spacing',
			'line-break',
			'line-height',
			'line-height-step',
			'list-style-image',
			'list-style-position',
			'list-style-type',
			'overflow-wrap',
			'tab-size',
			'text-align',
			'text-align-last',
			'text-autospace',
			'text-box',
			'text-box-edge',
			'text-box-trim',
			'text-combine-upright',
			'text-decoration-color',
			'text-decoration-inset',
			'text-decoration-line',
			'text-decoration-skip',
			'text-decoration-skip-ink',
			'text-decoration-style',
			'text-decoration-thickness',
			'text-emphasis-color',
			'text-emphasis-position',
			'text-emphasis-style',
			'text-fit',
			'text-indent',
			'text-justify',
			'text-overflow',
			'text-rendering',
			'text-shadow',
			'text-spacing-trim',
			'text-transform',
			'text-underline-offset',
			'text-underline-position',
			'text-wrap',
			'text-wrap-mode',
			'text-wrap-style',
			'white-space',
			'white-space-collapse',
			'word-break',
			'word-spacing',
			'word-wrap',
		],
	},
	effects: {
		place: 'anyRule',
		description: 'Filters, clipping and masks',
		properties: [
			'backdrop-filter',
			'clip-path',
			'clip-rule',
			'filter',
			'image-rendering',
			'image-resolution',
			'mask-border-mode',
			'mask-border-outset',
			'mask-border-repeat',
			'mask-border-slice',
			'mask-border-source',
			'mask-border-width',
			'mask-clip',
			'mask-composite',
			'mask-image',
			'mask-mode',
			'mask-origin',
			'mask-position',
			'mask-repeat',
			'mask-size',
			'mask-type',
		],
	},
	transforms: {
		place: 'anyRule',
		description:
			"Transforms, which change how a box is drawn but not its place in the page's flow",
		properties: [
			'backface-visibility',
			'perspective',
			'perspective-origin',
			'rotate',
			'scale',
			'transform',
			'transform-box',
			'transform-origin',
			'transform-style',
			'translate',
		],
	},
	transitions: {
		place: 'anyRule',
		description: 'How a change of look is animated',
		properties: [
			'transition-behavior',
			'transition-delay',
			'transition-duration',
			'transition-property',
			'transition-timing-function',
		],
	},
	feedback: {
		place: 'anyRule',
		description:
			"How the pointer and the text cursor show, and whether a control keeps the browser's own look",
		properties: [
			'appearance',
			'caret-animation',
			'caret-shape',
			'cursor',
		],
	},
	iconPaint: {
		place: 'anyRule',
		description: "How an icon's shapes are painted",
		properties: [
			'color-interpolation-filters',
			'fill',
			'fill-opacity',
			'fill-rule',
			'flood-color',
			'flood-opacity',
			'lighting-color',
			'marker-end',
			'marker-mid',
			'marker-start',
			'paint-order',
			'shape-rendering',
			'stop-color',
			'stop-opacity',
			'stroke-color',
			'stroke-dasharray',
			'stroke-dashoffset',
			'stroke-linecap',
			'stroke-linejoin',
			'stroke-miterlimit',
			'stroke-opacity',
			'stroke-width',
			'text-anchor',
			'vector-effect',
		],
	},
	ownContent: {
		place: 'ownContent',
		description:
			"How a box's own content is arranged and sized. On a box that can hold blocks these arrange the blocks, which is layout's",
		properties: [
			'align-content',
			'align-items',
			'aspect-ratio',
			'block-size',
			'box-sizing',
			'column-gap',
			'display',
			'field-sizing',
			'flex-direction',
			'flex-wrap',
			'frame-sizing',
			'grid-auto-columns',
			'grid-auto-flow',
			'grid-auto-rows',
			'grid-template-areas',
			'grid-template-columns',
			'grid-template-rows',
			'height',
			'inline-size',
			'justify-content',
			'justify-items',
			'line-clamp',
			'max-block-size',
			'max-height',
			'max-inline-size',
			'max-lines',
			'max-width',
			'min-block-size',
			'min-height',
			'min-inline-size',
			'min-width',
			'object-fit',
			'object-position',
			'object-view-box',
			'overflow',
			'overflow-block',
			'overflow-clip-margin',
			'overflow-inline',
			'overflow-x',
			'overflow-y',
			'row-gap',
			'width',
		],
	},
	placing: {
		place: 'decorations',
		description: 'Where a box sits and what it says: a theme places only its own decorations',
		properties: [
			'bottom',
			'content',
			'inset-block-end',
			'inset-block-start',
			'inset-inline-end',
			'inset-inline-start',
			'left',
			'margin-block-end',
			'margin-block-start',
			'margin-bottom',
			'margin-inline-end',
			'margin-inline-start',
			'margin-left',
			'margin-right',
			'margin-top',
			'pointer-events',
			'position',
			'position-anchor',
			'position-area',
			'position-try-fallbacks',
			'position-try-order',
			'position-visibility',
			'right',
			'top',
			'z-index',
		],
	},
	pageFlow: {
		place: 'never',
		description:
			"Where a box sits among the boxes around it, and how a page's blocks flow: layout's",
		properties: [
			'align-self',
			'alignment-baseline',
			'anchor-name',
			'anchor-scope',
			'baseline-shift',
			'baseline-source',
			'border-collapse',
			'border-spacing',
			'break-after',
			'break-before',
			'break-inside',
			'caption-side',
			'clear',
			'column-count',
			'column-fill',
			'column-height',
			'column-rule-color',
			'column-rule-style',
			'column-rule-width',
			'column-span',
			'column-width',
			'column-wrap',
			'dominant-baseline',
			'empty-cells',
			'flex-basis',
			'flex-grow',
			'flex-line-count',
			'flex-shrink',
			'float',
			'grid-column-end',
			'grid-column-start',
			'grid-row-end',
			'grid-row-start',
			'justify-self',
			'margin-trim',
			'offset-anchor',
			'offset-distance',
			'offset-path',
			'offset-position',
			'offset-rotate',
			'order',
			'orphans',
			'page',
			'reading-flow',
			'reading-order',
			'shape-image-threshold',
			'shape-margin',
			'shape-outside',
			'table-layout',
			'vertical-align',
			'widows',
			'zoom',
		],
	},
	writing: {
		place: 'never',
		description: "Which way text runs, which is the content's, by its language",
		properties: [
			'direction',
			'text-orientation',
			'unicode-bidi',
			'writing-mode',
		],
	},
	containersAndScrolling: {
		place: 'never',
		description: 'Containers and scrolling, which work the same under every theme',
		properties: [
			'contain',
			'contain-intrinsic-block-size',
			'contain-intrinsic-height',
			'contain-intrinsic-inline-size',
			'contain-intrinsic-width',
			'container-name',
			'container-type',
			'content-visibility',
			'interpolate-size',
			'overflow-anchor',
			'overscroll-behavior',
			'overscroll-behavior-block',
			'overscroll-behavior-inline',
			'overscroll-behavior-x',
			'overscroll-behavior-y',
			'scroll-axis-lock',
			'scroll-behavior',
			'scroll-initial-target',
			'scroll-margin-block-end',
			'scroll-margin-block-start',
			'scroll-margin-bottom',
			'scroll-margin-inline-end',
			'scroll-margin-inline-start',
			'scroll-margin-left',
			'scroll-margin-right',
			'scroll-margin-top',
			'scroll-marker-group',
			'scroll-padding-block-end',
			'scroll-padding-block-start',
			'scroll-padding-bottom',
			'scroll-padding-inline-end',
			'scroll-padding-inline-start',
			'scroll-padding-left',
			'scroll-padding-right',
			'scroll-padding-top',
			'scroll-snap-align',
			'scroll-snap-stop',
			'scroll-snap-type',
			'scroll-target-group',
			'scroll-timeline-axis',
			'scroll-timeline-name',
			'scrollbar-gutter',
			'scrollbar-width',
		],
	},
	behaviour: {
		place: 'never',
		description:
			"Behaviour or content, not a look: animations, which name keyframes a theme cannot hold; counters, quotes and ruby, which are the content's; an icon's shapes; hiding; what a person can select or touch",
		properties: [
			'all',
			'animation-composition',
			'animation-delay',
			'animation-direction',
			'animation-duration',
			'animation-fill-mode',
			'animation-iteration-count',
			'animation-name',
			'animation-play-state',
			'animation-range-end',
			'animation-range-start',
			'animation-timeline',
			'animation-timing-function',
			'animation-trigger',
			'counter-increment',
			'counter-reset',
			'counter-set',
			'cx',
			'cy',
			'd',
			'dynamic-range-limit',
			'forced-color-adjust',
			'image-orientation',
			'interactivity',
			'interest-delay-end',
			'interest-delay-start',
			'link-parameters',
			'math-depth',
			'math-shift',
			'math-style',
			'overlay',
			'path-length',
			'print-color-adjust',
			'quotes',
			'r',
			'resize',
			'ruby-align',
			'ruby-merge',
			'ruby-overhang',
			'ruby-position',
			'rx',
			'ry',
			'speak-as',
			'text-size-adjust',
			'timeline-scope',
			'timeline-trigger-activation-range-end',
			'timeline-trigger-activation-range-start',
			'timeline-trigger-active-range-end',
			'timeline-trigger-active-range-start',
			'timeline-trigger-name',
			'timeline-trigger-source',
			'touch-action',
			'trigger-scope',
			'user-select',
			'view-timeline-axis',
			'view-timeline-inset',
			'view-timeline-name',
			'view-transition-class',
			'view-transition-name',
			'view-transition-scope',
			'visibility',
			'will-change',
			'window-drag',
			'x',
			'y',
		],
	},
} as const satisfies Record<string, PropertyFamily>

type Families = typeof PROPERTY_FAMILIES
// A property a theme may set: one of a family whose place isn't `never`.
export type ThemePropertyName = {
	[F in keyof Families]: Families[F]['place'] extends 'never'
		? never
		: Families[F]['properties'][number]
}[keyof Families]

// The properties a theme may set on their way out: each still works, until a later release removes
// it (docs/design-system/changing-the-vocabulary.md, "Removing or changing a name").
export const DEPRECATED_PROPERTIES: readonly ThemePropertyName[] = []

// Out by rule, read from the data: a browser-prefixed or non-standard property, as a theme is
// written in standard CSS; and a shorthand, as it resets longhands other rules on the element set.
export function outByRule(name: CssPropertyName): boolean {
	const data = cssProperties[name]
	return (
		name.startsWith('-')
		|| data.status === 'nonstandard'
		|| data.status === 'obsolete'
		|| Array.isArray(data.initial)
	)
}

export interface ThemeProperty {
	name: CssPropertyName
	place: (typeof THEME_PROPERTY_PLACES)[number]
	// Whether a box's value reaches the boxes inside it (CSS's inherited).
	passesDown: boolean
}

// The properties a theme may set, by name.
export const THEME_PROPERTIES: readonly ThemeProperty[] = Object.values(PROPERTY_FAMILIES)
	.flatMap(({ place, properties }) =>
		place === 'never'
			? []
			: properties.map((name) => ({
					name,
					place,
					passesDown: cssProperties[name].inherited,
				})),
	)
	.sort((a, b) => a.name.localeCompare(b.name))

// ─── The spec's parts ────────────────────────────────────────────────────
// The parts every theme shares by fixed names, read and set without declaring them: the layout
// channels, the colour pairs' properties, the three the app reads (docs/design-system/themes/README.md,
// "Parts the app reads"), and the divider line, which the fixed CSS between children and rows reads.
// The spec's parts it describes only in words, each with what it holds as those words say, in CSS's
// value definition syntax: a line's width and the gap beside it are lengths, the ring's alpha a
// number from 0 to 1, and the divider "a line as `border` writes it".
const SPEC_PARTS_IN_WORDS = [
	['--sfx-line-width', '<length>'],
	['--sfx-line-gap', '<length>'],
	['--sfx-ring-alpha', '<number [0,1]>'],
	['--sf-divider', "<'border'>"],
] as const

export const SPEC_PARTS: readonly `--${string}`[] = [
	...CHANNELS,
	...PAIR_PROPERTIES,
	...SPEC_PARTS_IN_WORDS.map(([part]) => part),
]

// What a family's classes set a spec part to: a value of the kind of the tokens it's made from,
// which share one kind.
function typeOfWhatFamilySets(family: string): string {
	const kinds = new Set(
		TOKENS_IN_FULL.flatMap(({ name }) => {
			const token = findToken(name)
			return token?.makes.some((made) => made.family === family) ? [token.kind] : []
		}),
	)
	const [kind, ...others] = kinds
	if (kind === undefined || others.length > 0)
		throw new Error(`The tokens the ${family} classes are made from have ${kinds.size} kinds`)
	return TOKEN_KIND_TYPES[kind]
}

// What each spec part holds, in CSS's value definition syntax, as a value set for it and every read
// of it are checked against: a layout channel what the room classes set it to (spacing steps), a
// pair property what its class sets it to (a colour, or an alpha step), and the rest as the spec's
// words say.
export const SPEC_PART_TYPES: readonly (readonly [`--${string}`, string])[] = [
	...CHANNELS.map((channel) => [channel, typeOfWhatFamilySets('room')] as const),
	...PAIR_PROPERTIES.map((pair) => [pair, typeOfWhatFamilySets(familySetting(pair))] as const),
	...SPEC_PARTS_IN_WORDS,
]

// The family whose class sets a pair property.
function familySetting(pair: string): string {
	const found = Object.entries(CLASS_FAMILIES).find(([, { classes }]) =>
		Object.values<object>(classes).some(
			(kind) => 'pairProperty' in kind && kind.pairProperty === pair,
		),
	)
	if (!found) throw new Error(`No class sets ${pair}`)
	return found[0]
}

// The spec's parts on their way out, as the properties' above. The list above is put together from
// others, so its names aren't known to the type checker: the release's tests check each is one.
export const DEPRECATED_SPEC_PARTS: readonly (typeof SPEC_PARTS)[number][] = []
