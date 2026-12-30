// The SF system's tokens: the settings a theme gives values to, each with its kind, its meaning
// and the classes it makes, whichever root theme is underneath. The seed's values are typed by
// them, the generator makes their classes from them, and the design system's pages make their token
// lists from them (`pnpm docs:lists`).

// What a value is, so a tool knows how to edit it.
export const TOKEN_KINDS = [
	'color-triplet',
	'length',
	'number',
	'text',
	'shadow',
	'duration',
] as const
export type TokenKind = (typeof TOKEN_KINDS)[number]

// What a token of each kind holds, in CSS's value definition syntax, as its value and every read
// of it are checked against. A colour token is read where a colour goes; a text token is a font
// list, which `<'font-family'>#` is by CSS's own definition (one item of the property, as a list);
// a shadow token is one shadow or several, and a duration token a length of time, as the W3C design
// tokens format has them.
export const TOKEN_KIND_TYPES = {
	'color-triplet': '<color>',
	length: '<length>',
	number: '<number>',
	text: "<'font-family'>#",
	shadow: '<shadow>#',
	duration: '<time>',
} as const satisfies Record<TokenKind, string>

// A composite token's parts, by the kind of token that holds it: the W3C design tokens format's
// names, which a token read's role names and the stylesheet writes one by one.
export const COMPOSITE_PARTS = {
	shadow: ['color', 'offsetX', 'offsetY', 'blur', 'spread', 'inset'],
} as const satisfies Partial<Record<TokenKind, readonly string[]>>

// What each part of a composite token holds, as its kinds' types above: the W3C format's shadow
// gives a colour and four dimensions; `inset` is a flag, holding no value.
export const COMPOSITE_PART_TYPES = {
	shadow: {
		color: '<color>',
		offsetX: '<length>',
		offsetY: '<length>',
		blur: '<length>',
		spread: '<length>',
		inset: null,
	},
} as const satisfies {
	[K in keyof typeof COMPOSITE_PARTS]: Record<(typeof COMPOSITE_PARTS)[K][number], string | null>
}

// The composite tokens' parts above on their way out, by kind and part (`shadow.blur`): each still
// works, until a later release removes it (docs/design-system/changing-the-vocabulary.md,
// "Removing or changing a name").
type CompositePartName = {
	[K in keyof typeof COMPOSITE_PARTS]: `${K}.${(typeof COMPOSITE_PARTS)[K][number]}`
}[keyof typeof COMPOSITE_PARTS]
export const DEPRECATED_COMPOSITE_PARTS: readonly CompositePartName[] = []

// A class a family makes: its prefix, and what it sets in the usual CSS or design term, as the
// Reference lists it. A `property` or `themeColour` class sets the property its setting names, so
// its words are that property's (PROPERTY_WORDS).
interface MadeClassKind {
	prefix: string
	words: string
}
interface PropertyClassKind {
	prefix: string
}
// A class that sets a pair property, the custom property through which it and the class it pairs
// with make one colour (docs/design-system/essentials/colour.md, "Pair properties").
interface PairedClassKind extends MadeClassKind {
	pairProperty: `--sf-${string}`
}
// The colour classes and their alpha classes, which pair by kind: `sf-bg-*` with `sf-bg-alpha-*`.
export const COLOUR_KINDS = ['background', 'words', 'border', 'shadow'] as const
export type ColourKind = (typeof COLOUR_KINDS)[number]

// The classes a setting makes, each family a closed set of names, each named by what it does: its
// prefix followed by the setting's name without `--sf-` (`name`), or by its step in its range
// (`step`).
export const CLASS_FAMILIES = {
	property: { classes: { sets: { prefix: 'sf-' } }, from: 'name' },
	// The layouts' room channels.
	room: {
		classes: {
			gap: { prefix: 'sf-gap-', words: 'gap' },
			padding: { prefix: 'sf-padding-', words: 'padding' },
		},
		from: 'step',
	},
	// The token's shadow, in the box's shadow colour where set, else its own.
	shadow: { classes: { shadow: { prefix: 'sf-', words: 'shadow' } }, from: 'name' },
	colour: {
		classes: {
			background: { prefix: 'sf-bg-', words: 'background colour' },
			words: { prefix: 'sf-color-', words: 'text colour' },
			border: { prefix: 'sf-border-', words: 'border colour' },
			// A shadow's colour can't set `box-shadow`, which needs the shape too: the shadow class
			// reads it.
			shadow: {
				prefix: 'sf-shadow-color-',
				words: 'shadow colour',
				pairProperty: '--sf-shadow-color',
			},
		},
		from: 'name',
	},
	// How strongly each colour class above shows: the colour class of its kind reads its pair
	// property.
	seeThrough: {
		classes: {
			background: {
				prefix: 'sf-bg-alpha-',
				words: "background colour's alpha",
				pairProperty: '--sf-bg-alpha',
			},
			words: {
				prefix: 'sf-color-alpha-',
				words: "text colour's alpha",
				pairProperty: '--sf-color-alpha',
			},
			border: {
				prefix: 'sf-border-alpha-',
				words: "border colour's alpha",
				pairProperty: '--sf-border-alpha',
			},
			shadow: {
				prefix: 'sf-shadow-alpha-',
				words: "shadow colour's alpha",
				pairProperty: '--sf-shadow-alpha',
			},
		},
		from: 'step',
	},
	// The colour of the property the setting names.
	themeColour: { classes: { sets: { prefix: 'sf-' } }, from: 'name' },
} as const satisfies {
	property: { classes: { sets: PropertyClassKind }; from: 'name' }
	room: { classes: Record<string, MadeClassKind>; from: 'step' }
	shadow: { classes: Record<string, MadeClassKind>; from: 'name' }
	colour: {
		classes: Record<Exclude<ColourKind, 'shadow'>, MadeClassKind> & { shadow: PairedClassKind }
		from: 'name'
	}
	seeThrough: { classes: Record<ColourKind, PairedClassKind>; from: 'step' }
	themeColour: { classes: { sets: PropertyClassKind }; from: 'name' }
}

// The properties a `property` class can set, and a `themeColour` class.
export type TokenProperty =
	| 'font-family'
	| 'font-weight'
	| 'font-size'
	| 'line-height'
	| 'letter-spacing'
	| 'border-radius'
	| 'opacity'
export type ColourProperty = 'color' | 'border-color'

// What a `property` or `themeColour` class sets, in the usual CSS or design term.
const PROPERTY_WORDS = {
	'font-family': 'font family',
	'font-weight': 'font weight',
	'font-size': 'font size',
	'line-height': 'line height',
	'letter-spacing': 'letter spacing',
	'border-radius': 'corner radius',
	opacity: 'opacity',
	color: 'text colour',
	'border-color': 'border colour',
} as const satisfies Record<TokenProperty | ColourProperty, string>

type Families = typeof CLASS_FAMILIES
// The families named after a range's step, which only a range makes.
type StepFamilyName = {
	[F in keyof Families]: Families[F]['from'] extends 'step' ? F : never
}[keyof Families]

export interface StepFamily {
	family: StepFamilyName
}
// The families named after the setting, which a range or a semantic token makes.
export type NameFamily =
	| { family: 'property'; property: TokenProperty }
	| { family: 'themeColour'; property: ColourProperty }
	| { family: Exclude<keyof Families, StepFamilyName | 'property' | 'themeColour'> }
export type ClassFamily = StepFamily | NameFamily

const sets = (property: TokenProperty): NameFamily => ({ family: 'property', property })
const ROOM: StepFamily = { family: 'room' }
const SHADOW: NameFamily = { family: 'shadow' }
const COLOUR: NameFamily = { family: 'colour' }
const SEE_THROUGH: StepFamily = { family: 'seeThrough' }
const colours = (property: ColourProperty): NameFamily => ({ family: 'themeColour', property })

interface Range {
	kind: TokenKind
	steps: readonly string[]
	// What every step is for: one sentence of intent, never a look or how the CSS does it. Plain
	// text, as the pages show it in a text block.
	description: string
	makes: readonly ClassFamily[]
}

// A range is a fixed scale of steps: `--sf-text-xl` is the range text's step xl. A theme sets the
// values; the steps are fixed.
export const TOKEN_RANGES = {
	text: {
		kind: 'length',
		steps: [
			'xs',
			'sm',
			'base',
			'lg',
			'xl',
			'2xl',
			'3xl',
			'4xl',
			'5xl',
			'6xl',
			'7xl',
			'8xl',
			'9xl',
		],
		description: 'How big text is, from smallest to largest',
		makes: [sets('font-size')],
	},
	leading: {
		kind: 'number',
		steps: ['none', 'tight', 'snug', 'normal', 'relaxed', 'loose'],
		description: 'How far apart the lines of a paragraph sit, from tightest to loosest',
		makes: [sets('line-height')],
	},
	tracking: {
		kind: 'length',
		steps: ['tight', 'normal', 'wide'],
		description: "How far apart letters sit, closer or wider than the font's own spacing",
		makes: [sets('letter-spacing')],
	},
	weight: {
		kind: 'number',
		steps: ['1', '2', '3', '4'],
		description: 'How heavy text is',
		makes: [sets('font-weight')],
	},
	font: {
		kind: 'text',
		steps: ['1', '2', '3', 'mono'],
		description:
			"The theme's typefaces: 1 for the page's text, 2 and 3 for the theme to use where it wants, mono for code",
		makes: [sets('font-family')],
	},
	spacing: {
		kind: 'length',
		steps: ['none', '2xs', 'xs', 'sm', 'md', 'lg', 'xl'],
		description: 'How much room sits between and around things, from none to the most',
		makes: [ROOM],
	},
	radius: {
		kind: 'length',
		steps: ['0', '1', '2', '3', 'full'],
		description: "How rounded a box's corners are; full gives fully rounded ends",
		makes: [sets('border-radius')],
	},
	stroke: {
		kind: 'length',
		steps: ['1', '2', '3'],
		description: 'How thick a line is',
		makes: [],
	},
	shadow: {
		kind: 'shadow',
		steps: ['sm', 'md', 'lg', 'xl'],
		description:
			"A box's shadow, for how far above what's beneath it the box seems, from just above (sm) to well above (xl)",
		makes: [SHADOW],
	},
	blur: {
		kind: 'length',
		steps: ['sm', 'md'],
		description: "How much a box blurs what's behind it, from a little to more",
		makes: [],
	},
	primary: {
		kind: 'color-triplet',
		steps: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
		description: "The brand colour's shades",
		makes: [COLOUR],
	},
	surface: {
		kind: 'color-triplet',
		steps: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
		description: 'The neutral shades surfaces and lines are drawn from',
		makes: [COLOUR],
	},
	alpha: {
		kind: 'number',
		steps: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
		description: 'How strongly one colour shows, so a tint or a faint line can be drawn in it',
		makes: [SEE_THROUGH],
	},
	opacity: {
		kind: 'number',
		steps: ['1', '2', '3', '4', '5', '6', '7'],
		description: 'How see-through a whole element is, its text and pictures included',
		makes: [sets('opacity')],
	},
} as const satisfies Record<string, Range>

// Each range's steps on their way out: each still works, until a later release removes it
// (docs/design-system/changing-the-vocabulary.md, "Removing or changing a name").
export const DEPRECATED_STEPS: {
	readonly [R in RangeName]?: readonly Ranges[R]['steps'][number][]
} = {}

export interface Semantic {
	kind: TokenKind
	// What it's for, as a range's description.
	description: string
	makes: readonly NameFamily[]
	// On its way out, as a range's deprecated steps.
	deprecated?: true
}
type Colour = Semantic & { kind: 'color-triplet' }

// A colour role's three settings, each role's meaning being its sf-variant- class's.
const fill = (role: string): Colour => ({
	kind: 'color-triplet',
	description: `The ${role} colour as a fill: what a box in it is painted with, such as a loud button, a tint or an avatar`,
	makes: [COLOUR],
})
const ink = (role: string): Colour => ({
	kind: 'color-triplet',
	description: `The ${role} colour's lines and marks on the page, such as the line round a block or field, a tick and a coloured icon`,
	makes: [COLOUR],
})
const wordsOn = (role: string): Colour => ({
	kind: 'color-triplet',
	description: `The colour of text on a solid ${role} fill`,
	makes: [COLOUR, colours('color')],
})

// A semantic token is one setting with a meaning of its own.
export const SEMANTIC_TOKENS = {
	'--sf-fg_primary': {
		kind: 'color-triplet',
		description: 'The colour text is drawn in, unless something says otherwise',
		makes: [COLOUR, colours('color')],
	},
	'--sf-fg_inverted': {
		kind: 'color-triplet',
		description: 'The colour of text on a fill in the text colour, such as a loud plain button',
		makes: [COLOUR, colours('color')],
	},
	'--sf-surface_page': {
		kind: 'color-triplet',
		description: "The page's own surface, which everything not raised above it sits on",
		makes: [COLOUR],
	},
	'--sf-border_color': {
		kind: 'color-triplet',
		description:
			"The colour of lines that only separate things, such as dividers, a card's edge and a table's lines",
		makes: [COLOUR, colours('border-color')],
	},
	'--sf-border_alpha': {
		kind: 'number',
		description: 'How strongly those separating lines show',
		makes: [],
	},
	'--sf-shadow': {
		kind: 'color-triplet',
		description: "The colour of the theme's shadows",
		makes: [COLOUR],
	},
	'--sf-shadow-opacity': { kind: 'number', description: 'How strongly shadows show', makes: [] },
	'--sf-primary': fill('primary'),
	'--sf-danger': fill('danger'),
	'--sf-warning': fill('warning'),
	'--sf-success': fill('success'),
	'--sf-info': fill('info'),
	'--sf-primary_ink': ink('primary'),
	'--sf-danger_ink': ink('danger'),
	'--sf-warning_ink': ink('warning'),
	'--sf-success_ink': ink('success'),
	'--sf-info_ink': ink('info'),
	'--sf-fg_on_primary': wordsOn('primary'),
	'--sf-fg_on_danger': wordsOn('danger'),
	'--sf-fg_on_warning': wordsOn('warning'),
	'--sf-fg_on_success': wordsOn('success'),
	'--sf-fg_on_info': wordsOn('info'),
	// The accent beside the brand: the brand says whose site it is, the accent marks what is acted on
	// or picked out. Not a colour role, as no class means it: links, current, selected and featured
	// are drawn in it. By default it's the brand (TOKEN_DEFAULTS).
	'--sf-accent': {
		kind: 'color-triplet',
		description:
			'The accent colour as a fill: what a box that is picked out is painted with, such as a current or selected tint and a featured box',
		makes: [COLOUR],
	},
	'--sf-accent_ink': {
		kind: 'color-triplet',
		description:
			"The accent colour's lines and marks on the page, such as a current item's edge and a tick",
		makes: [COLOUR],
	},
	'--sf-fg_on_accent': {
		kind: 'color-triplet',
		description: 'The colour of text on a solid accent fill',
		makes: [COLOUR, colours('color')],
	},
	'--sf-spacing_page': {
		kind: 'length',
		description: "The room between the screen's edges and the page's content",
		makes: [],
	},
	'--sf-width_page': {
		kind: 'length',
		description: "The widest the page's content gets",
		makes: [],
	},
	'--sf-icon_scale': {
		kind: 'number',
		description: 'How big an icon is, as a multiple of the size of the text it sits with',
		makes: [],
	},
	'--sf-motion_duration': {
		kind: 'duration',
		description:
			"How long a small change takes to show, such as a hover's colour or a fade; a theme works out its longer motion from it",
		makes: [],
	},
} as const satisfies Record<`--sf-${string}`, Semantic>

type Ranges = typeof TOKEN_RANGES
export type RangeName = keyof Ranges
// Each range's names from its own steps, so `--sf-text-1` is no name.
export type TokenName =
	| { [R in RangeName]: `--sf-${R}-${Ranges[R]['steps'][number]}` }[RangeName]
	| keyof typeof SEMANTIC_TOKENS

type Semantics = typeof SEMANTIC_TOKENS
type SemanticOfKind<K extends TokenKind> = {
	[N in keyof Semantics]: Semantics[N]['kind'] extends K ? N : never
}[keyof Semantics]
// A colour with an alpha of its own, a number, which it shows at unless an alpha class says
// otherwise.
export type TokenStrengths = Partial<
	Record<SemanticOfKind<'color-triplet'>, SemanticOfKind<'number'>>
>
export const STRENGTHS = {
	'--sf-border_color': '--sf-border_alpha',
} as const satisfies TokenStrengths

export interface Token {
	name: string
	kind: TokenKind
	makes: readonly ClassFamily[]
	// A range's name and step, for the classes made from it and the editor's choices.
	range?: RangeName
	step?: string
	strength?: string
	deprecated: boolean
}

// The tokens on their way out: the ranges' deprecated steps, and the semantic tokens marked so.
const DEPRECATED_TOKENS = new Set<string>([
	...Object.entries(DEPRECATED_STEPS).flatMap(([range, steps]) =>
		steps.map((step) => `--sf-${range}-${step}`),
	),
	...Object.entries<Semantic>(SEMANTIC_TOKENS).flatMap(([name, { deprecated }]) =>
		deprecated ? [name] : [],
	),
])

// The ranges' names, as their type knows them: to TypeScript an object's keys are only strings, as
// an object may hold more than its type says.
const isRangeName = (name: string): name is RangeName => Object.hasOwn(TOKEN_RANGES, name)
const RANGE_NAMES = Object.keys(TOKEN_RANGES).filter(isRangeName)

const BY_NAME = new Map<string, Token>()
for (const range of RANGE_NAMES) {
	const { kind, steps, makes } = TOKEN_RANGES[range]
	for (const step of steps) {
		const name = `--sf-${range}-${step}`
		BY_NAME.set(name, {
			name,
			kind,
			makes,
			range,
			step,
			deprecated: DEPRECATED_TOKENS.has(name),
		})
	}
}
for (const [name, { kind, makes }] of Object.entries(SEMANTIC_TOKENS))
	BY_NAME.set(name, { name, kind, makes, deprecated: DEPRECATED_TOKENS.has(name) })
for (const [name, strength] of Object.entries(STRENGTHS)) {
	const token = BY_NAME.get(name)
	if (token) token.strength = strength
}

// The spec's token of that name, or undefined when the spec has none.
export const findToken = (name: string): Token | undefined => BY_NAME.get(name)

// The kinds of class one family makes for a setting, each with its words.
const kindsOf = (made: ClassFamily): MadeClassKind[] =>
	'property' in made
		? [
				{
					prefix: CLASS_FAMILIES[made.family].classes.sets.prefix,
					words: PROPERTY_WORDS[made.property],
				},
			]
		: Object.values<MadeClassKind>(CLASS_FAMILIES[made.family].classes)

// The names of the classes a setting makes: a range's with `*` for its step (`sf-text-*`).
const classNames = (name: string, makes: readonly ClassFamily[], range: boolean): string[] =>
	makes.flatMap((made) => {
		const end =
			CLASS_FAMILIES[made.family].from === 'step'
				? '*'
				: name.slice('--sf-'.length) + (range ? '-*' : '')
		return kindsOf(made).map(({ prefix }) => prefix + end)
	})

export interface ListedToken {
	// A range's name ends in `*` (`--sf-text-*`).
	name: string
	description: string
	steps?: readonly string[]
	// A range's deprecated steps.
	deprecatedSteps?: readonly string[]
	// Whether a semantic token is deprecated.
	deprecated?: boolean
	classes: string[]
}

// Every range and semantic token as the pages list them.
export const TOKEN_LIST: readonly ListedToken[] = [
	...Object.entries(TOKEN_RANGES).map(([range, { description, steps, makes }]) => ({
		name: `--sf-${range}-*`,
		description,
		steps,
		deprecatedSteps: steps.filter((step) => DEPRECATED_TOKENS.has(`--sf-${range}-${step}`)),
		classes: classNames(`--sf-${range}`, makes, true),
	})),
	...Object.entries(SEMANTIC_TOKENS).map(([name, { description, makes }]) => ({
		name,
		description,
		deprecated: DEPRECATED_TOKENS.has(name),
		classes: classNames(name, makes, false),
	})),
]

// A token or a class it makes, in full, as the Reference lists it: `listedAs` is the name the
// token's page lists it by (a range's step by its range, `--sf-text-*`).
export interface TokenInFull {
	name: string
	listedAs: string
	description: string
	step?: string
	deprecated: boolean
}
export interface MadeClass {
	name: string
	// What it sets (CLASS_FAMILIES).
	words: string
	token: string
	listedAs: string
	// Whether its token is deprecated.
	deprecated: boolean
}

// Every token in full: each range's steps in order, then the semantic tokens.
export const TOKENS_IN_FULL: readonly TokenInFull[] = [
	...Object.entries(TOKEN_RANGES).flatMap(([range, { description, steps }]) =>
		steps.map((step) => ({
			name: `--sf-${range}-${step}`,
			listedAs: `--sf-${range}-*`,
			description,
			step,
			deprecated: DEPRECATED_TOKENS.has(`--sf-${range}-${step}`),
		})),
	),
	...Object.entries(SEMANTIC_TOKENS).map(([name, { description }]) => ({
		name,
		listedAs: name,
		description,
		deprecated: DEPRECATED_TOKENS.has(name),
	})),
]

// Every class the tokens make, in their tokens' order: a range's by kind, each through its steps
// (`sf-bg-primary-1` to `-9`, then `sf-color-primary-1`).
export const MADE_CLASSES: readonly MadeClass[] = [
	...Object.entries(TOKEN_RANGES).flatMap(([range, { steps, makes }]) =>
		makes.flatMap((made) => {
			const byStep = CLASS_FAMILIES[made.family].from === 'step'
			return kindsOf(made).flatMap(({ prefix, words }) =>
				steps.map((step) => ({
					name: prefix + (byStep ? step : `${range}-${step}`),
					words,
					token: `--sf-${range}-${step}`,
					listedAs: `--sf-${range}-*`,
					deprecated: DEPRECATED_TOKENS.has(`--sf-${range}-${step}`),
				})),
			)
		}),
	),
	...Object.entries(SEMANTIC_TOKENS).flatMap(([name, { makes }]) =>
		makes.flatMap((made) =>
			kindsOf(made).map(({ prefix, words }) => ({
				name: prefix + name.slice('--sf-'.length),
				words,
				token: name,
				listedAs: name,
				deprecated: DEPRECATED_TOKENS.has(name),
			})),
		),
	),
]

// Every pair property the classes set, in their families' order.
export const PAIR_PROPERTIES: readonly `--sf-${string}`[] = Object.values(CLASS_FAMILIES).flatMap(
	({ classes }) =>
		Object.values<PropertyClassKind | MadeClassKind | PairedClassKind>(classes).flatMap(
			(kind) => ('pairProperty' in kind ? [kind.pairProperty] : []),
		),
)

// A value as JSON holds it.
type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

// A token's value where the main theme doesn't set it, or its value is left out (T-206). A token
// the spec adds comes with one, chosen with common sense, so its classes exist and the editor offers
// them on every site, whatever its theme; a main theme need only set the tokens without one. In the
// W3C design tokens format's form, as a theme file writes a token's value. The tokens from before
// defaults came have none: every main theme sets them. The release's tests refuse a token added
// without one, and a default taken away.
export const TOKEN_DEFAULTS: Readonly<Partial<Record<TokenName, JsonValue>>> = {
	// The accent is the brand unless a theme says otherwise: a theme from before the accent, or one
	// that changes only its brand, keeps one colour for both.
	'--sf-accent': { token: '--sf-primary' },
	'--sf-accent_ink': { token: '--sf-primary_ink' },
	'--sf-fg_on_accent': { token: '--sf-fg_on_primary' },
	// Nothing moves unless a theme says how long: 0 s makes every length worked out from it 0 too.
	'--sf-motion_duration': { value: 0, unit: 's' },
}
