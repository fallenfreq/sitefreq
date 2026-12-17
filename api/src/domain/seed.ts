import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import darkFile from '../../themes/dark.json' with { type: 'json' }
import rootFile from '../../themes/root.json' with { type: 'json' }
import type { Db } from '../db.js'
import { classVocabulary, enabledThemes, themes } from '../schemas/theme.js'
import {
	type ClassOnlyRuleInput,
	type ElementRuleInput,
	addVocabularyEntry,
	createClassRuleTrusted,
} from './classRules.js'
import { COLLAPSE_THRESHOLDS } from './collapseThresholdDefaults.js'
import { setCollapseThreshold } from './collapseThresholds.js'
import { seedDesignLists, wipeDesignLists } from './designLists.js'
import { DARK_TOKEN_OVERRIDES, ROOT_TOKENS, type TokenValues } from './rootThemeTokens.js'
import { themeFile } from './themeFile.js'
import { loadThemeFile } from './themeLoad.js'
import { createTheme, setEnabledThemes } from './themes.js'
import { setToken } from './themeTokens.js'

// ─── Fixture identities ──────────────────────────────────────────────────
// Themes use stable UUIDs so the seed is reproducible across environments. Root's and Dark's are
// their files'.

const ROOT_ID = rootFile.id
const DARK_ID = darkFile.id
const PINK_ID = '01000000-0000-7000-8000-000000000002'

// ─── Token data ──────────────────────────────────────────────────────────
// Our root and dark themes' values are rootThemeTokens.ts's; the pink theme's are here.

const PINK_TOKEN_OVERRIDES = {
	// Primary palette
	'--sf-primary-1': '255 204 230',
	'--sf-primary-2': '255 179 218',
	'--sf-primary-3': '255 153 204',
	'--sf-primary-4': '255 128 191',
	'--sf-primary-5': '255 102 178',
	'--sf-primary-6': '255 77 166',
	'--sf-primary-7': '255 51 153',
	'--sf-primary-8': '255 26 140',
	'--sf-primary-9': '255 0 128',

	// Surface palette
	'--sf-surface-0': '255 240 245',
	'--sf-surface-1': '255 220 235',
	'--sf-surface-2': '255 210 230',
	'--sf-surface-3': '255 200 225',
	'--sf-surface-4': '255 180 215',
	'--sf-surface-5': '255 160 205',
	'--sf-surface-6': '255 140 195',
	'--sf-surface-7': '255 120 185',
	'--sf-surface-8': '255 100 175',
	'--sf-surface-9': '255 80 165',

	// Semantic
	'--sf-fg_primary': '102 0 51',
	'--sf-fg_inverted': '255 230 240',
	'--sf-fg_on_primary': '255 230 240',
} satisfies TokenValues

// ─── Rules (root theme defaults) ─────────────────────────────────────────
// Themes shift values through tokens; rules give classes their default
// property set. Compound rules (e.g., per-bundle variant specialisation)
// can be added per-theme without touching these.

type RuleSpec = ClassOnlyRuleInput | ElementRuleInput

// The line round an element (docs/design-system/themes/root-theme/parts.md, "Line parts"): each
// class that means something about it sets its part, and each draws the same line from all the
// parts there, so whichever rule wins draws them all. Parts left unset give a thin, solid line in
// the brand ink lying over the element's 1px edge, which stays as it is (a swatch sets a gap, so
// the line doesn't meet its colour). With keyboard focus the line takes the place of the focus
// outline, so it draws the ring itself, just outside the line.
const LINE_WIDTH = 'var(--sfx-line-width, var(--sf-stroke-2))'
const LINE_GAP = 'var(--sfx-line-gap, calc(0px - var(--sf-stroke-1)))'
const drawsLine = (classNames: [string, ...string[]]): RuleSpec[] => [
	{
		classNames,
		cssProperty: 'outline',
		value: `${LINE_WIDTH} var(--sfx-line-style, solid) rgb(var(--sfx-line-color, var(--sf-primary_ink)) / var(--sfx-line-alpha, 1))`,
	},
	{ classNames, cssProperty: 'outline-offset', value: LINE_GAP },
	// The ring just outside the line. A shadow can't leave a hole, so under the line it takes the
	// surface the element sits on: a dashed or faint line's gaps look as they do unfocused.
	{
		classNames,
		pseudo: ':focus-visible',
		cssProperty: 'box-shadow',
		value: `0 0 0 calc(${LINE_GAP} + ${LINE_WIDTH}) rgb(var(--sfx-surface-color, var(--sf-surface_page))), 0 0 0 calc(${LINE_GAP} + ${LINE_WIDTH} + var(--sf-stroke-2)) rgb(var(--sf-fg_primary) / var(--sfx-ring-alpha, 1))`,
	},
]

// A box's own fill (docs/design-system/themes/root-theme/parts.md, "Fill parts"): the class that
// gives it sets the part and draws from it. Surfaces and contexts draw from the part first, so a
// context never changes a fill, and whichever rule wins draws the same one. A theme changes a fill
// by setting its part.
type RuleSelector =
	| Omit<ClassOnlyRuleInput, 'cssProperty' | 'value'>
	| Omit<ElementRuleInput, 'cssProperty' | 'value'>
const fill = (selector: RuleSelector, color: string): RuleSpec[] => [
	{ ...selector, cssProperty: '--sfx-fill-color', value: color },
	{ ...selector, cssProperty: 'background', value: 'var(--sfx-fill-color)' },
]
// A tint's coloured border goes with its fill: a contained tint keeps it.
const fillBorder = (selector: RuleSelector, color: string): RuleSpec[] => [
	{ ...selector, cssProperty: '--sfx-fill-border-color', value: color },
	{ ...selector, cssProperty: 'border', value: '1px solid var(--sfx-fill-border-color)' },
]
/** A loud fill's faint edge, in its text's colour at an alpha, as the fill's border part: the
 * box keeps its own border's width. */
const loudEdge = (selector: RuleSelector, alpha: string): RuleSpec[] => [
	{
		...selector,
		cssProperty: '--sfx-fill-border-color',
		value: `rgb(var(--sf-fg_inverted) / ${alpha})`,
	},
	{ ...selector, cssProperty: 'border-color', value: 'var(--sfx-fill-border-color)' },
]
/** A surface's background, or the box's fill when it has one. */
const underFill = (background: string) => `var(--sfx-fill-color, ${background})`
/** A floating box's surface: its depth's (docs/design-system/themes/root-theme/README.md, "Floating
 * boxes"). */
const FLOATING_SURFACE = 'rgb(var(--sfx-surface-color, var(--sf-surface_page)))'
/** How far a colour's text steps towards the text colour under the pointer and pressed. */
const HOVER_STEP = '25%'
/** The hover look's tint: the text's colour, faint. */
const HOVER_TINT = 'rgb(from currentColor r g b / var(--sf-alpha-1))'
/** A stuck bar's shadow: soft, below it only (docs/design-system/themes/root-theme/README.md,
 * "Stuck bars"). */
const STUCK_SHADOW =
	'0 10px 32px -12px var(--sf-shadow-color, rgb(var(--sf-shadow) / var(--sf-shadow-opacity)))'
/** A border: the theme's border colour at its alpha
 * (docs/design-system/themes/root-theme/README.md, "Edges"). */
const BORDER = 'rgb(var(--sf-border_color) / var(--sf-border_alpha))'

// A box's text (docs/design-system/themes/root-theme/parts.md, "Text parts"): a colour or a fill
// sets what its text is and draws it at the alpha set (quiet's, or full under the pointer), so a
// quiet colour needs no rule of its own, and selected and current read the text instead of one rule
// per colour.
const words = (selector: RuleSelector, color: string): RuleSpec[] => [
	{ ...selector, cssProperty: '--sfx-text-color', value: color },
	{
		...selector,
		cssProperty: 'color',
		value: 'rgb(from var(--sfx-text-color) r g b / var(--sfx-text-alpha, 1))',
	},
]
// A colour's text and its icon, which quiet doesn't fade: quiet says less by dropping the edge
// and fill, as other systems' muted text is neutral. Faded, they fell to 2.90:1 (light's brand
// text) and 1.82:1 (dark's red icon on a menu); at full they pass on every surface (owner,
// 2026-11-29). Only a colour a box wears: one it takes from the box around it is just its text,
// which quiet fades, so a quiet thing in a colour wears the colour too (the parts aren't
// inherited, so nothing else could tell; owner, 2026-11-30).
const fullWords = (selector: RuleSelector, color: string): RuleSpec[] => [
	{ ...selector, cssProperty: '--sfx-text-color', value: color },
	{ ...selector, cssProperty: 'color', value: 'var(--sfx-text-color)' },
]
/** A colour's text: the colour mixed with the text colour, half by default, its chroma doubled;
 * then stepped towards the text colour by the step hover and pressed set (HOVER_STEP). */
const colourWords = (role: string, percent = 50) =>
	`color-mix(in oklab, oklch(from color-mix(in oklab, rgb(var(--sf-${role})) ${percent}%, rgb(var(--sf-fg_primary))) l calc(c * 2) h) calc(100% - var(--sfx-text-step, 0%)), rgb(var(--sf-fg_primary)))`
const BRAND_WORDS = colourWords('primary')
/** A compact unit's padding (chip, tag, status, counter): its size's, else a small default. */
const UNIT_UNSET = 'var(--sf-spacing-2xs)'
const UNIT_PADDING = `var(--sf-padding, ${UNIT_UNSET})`

// A box of text's padding (owner, 2026-12-02). A line of text has empty room above and below
// its letters that it hasn't beside them: the font's own, which grows with the text, so the sides
// get SIDE_ROOM more; and the line height's (1lh less 1em, half each way), which comes off the top
// and bottom, so on one line the box is as tall as one wearing sf-single-line and wrapped lines
// keep their line height (padding below zero is zero). The side room is never more than the
// padding, so a box with none hugs its text. A box holding only an icon or picture (sf-icon) and
// the switch keep even padding.
//   Each rule has the specificity of the padding rule it refines (its conditions are in :where) and
// is written after it (a longer selector sorts later), so whatever beat that padding beats this.
// The fallback means what that rule means with no --sf-padding set: none, or a unit's small
// default.
const SIDE_ROOM = '0.25em'
const NONE_UNSET = '0px'
const WORDS_ONLY = ':where(:not(.sf-icon, .sf-switch))'
const wordPadding = (selector: RuleSelector, unset: string): RuleSpec[] => {
	const padding = `var(--sf-padding, ${unset})`
	return [
		{ ...selector, cssProperty: 'padding-block', value: `calc(${padding} - (1lh - 1em) / 2)` },
		{
			...selector,
			cssProperty: 'padding-inline',
			value: `calc(${padding} + min(${SIDE_ROOM}, ${padding}))`,
		},
	]
}
/** The controls that hold text, and what each one's padding is with no --sf-padding set. */
const WORD_CONTROLS: readonly [RuleSelector, string][] = [
	[{ elementSelector: 'button', classNames: ['sf'] }, NONE_UNSET],
	[{ elementSelector: 'a', classNames: ['sf-button'] }, NONE_UNSET],
	[{ elementSelector: 'summary', classNames: ['sf'] }, NONE_UNSET],
	[{ classNames: ['sf-menu-item'] }, NONE_UNSET],
	[{ classNames: ['sf-field'] }, NONE_UNSET],
	[{ classNames: ['sf-chip'] }, UNIT_UNSET],
	[{ classNames: ['sf-tag'] }, UNIT_UNSET],
	[{ classNames: ['sf-status'] }, UNIT_UNSET],
]
const selectorOf = (selector: RuleSelector) =>
	`${selector.elementSelector ?? ''}${(selector.classNames ?? []).map((name) => `.${name}`).join('')}`
/** A box with a depth holds text when it's a control or a text element, or says so. */
const WORDS_IN_DEPTH = `:where(${[
	...WORD_CONTROLS.map(([selector]) => selectorOf(selector)),
	'p',
	'li',
	'blockquote',
	'.sf-text-block',
].join(', ')})${WORDS_ONLY}`

/** Each colour, and the role its fill, ink and text come from: featured's are the brand's. */
const COLOURS = [
	['featured', 'primary'],
	['primary', 'primary'],
	['danger', 'danger'],
	['warning', 'warning'],
	['success', 'success'],
	['info', 'info'],
] as const

// A tint: a colour mixed into the theme's tint base, 10% at rest and 10% more for each of hover
// and press; featured a step stronger, so a featured card stands out on the grey page as on white.
// Each theme makes its tints from its own base: light's white, as what's raised is; dark's page,
// so a tint sits just below what's raised and the colour's text on it keeps 4.5:1 (owner,
// 2026-11-29; mixed into near-black, a tint was a dark hole in a panel).
const tintOf = (color: string, percent: number, base: string) =>
	`color-mix(in oklab, ${color} ${percent}%, rgb(var(${base})))`
/** Current is its colour's tint, the brand's when it has none
 * (docs/design-system/themes/root-theme/parts.md, "Fill parts"). */
const CURRENT_TINT_COLOR = 'rgb(var(--sfx-tint-color, var(--sf-primary)))'
// Selected looks as current does: a toggle that's on and a selected option share one look, as in
// Material, Fluent and Spectrum, and two looks that only just differed read as a mistake (owner,
// 2026-11-29). The classes still say different things. A swatch, whose colour hides a tint,
// shows a dot when selected (sf-swatch).
const ON_STATES = ['sf-on-current', 'sf-on-selected'] as const
const TINT_REST = 10
/** Hover and press, each 10% more of the colour than the step before. */
const TINT_STEPS = [
	['sf-on-hover', 10],
	['sf-on-active', 20],
] as const
// A tinted box's tint is its fill part, which the root theme draws
// (docs/design-system/themes/root-theme/parts.md, "Fill parts").
const tintRules = (base: string): RuleSpec[] => [
	...COLOURS.flatMap(([variant, role]): RuleSpec[] => {
		const rest = variant === 'featured' ? TINT_REST + 10 : TINT_REST
		const color = `rgb(var(--sf-${role}))`
		const tinted: [string, string] = ['sf-loudness-2', `sf-variant-${variant}`]
		return [
			{
				classNames: tinted,
				cssProperty: '--sfx-fill-color',
				value: tintOf(color, rest, base),
			},
			...TINT_STEPS.map(([state, more]): RuleSpec => ({
				classNames: [state, ...tinted],
				cssProperty: 'background',
				value: tintOf(color, rest + more, base),
			})),
		]
	}),
	...ON_STATES.flatMap((on) =>
		([[undefined, 0], ...TINT_STEPS] as const).map(([step, more]): RuleSpec => ({
			classNames: step ? [step, on] : [on],
			cssProperty: 'background',
			value: underFill(tintOf(CURRENT_TINT_COLOR, TINT_REST + more, base)),
		})),
	),
]

// Current, for a box at loudness 2 or 3: the rule names only the loudness, so one with no fill of
// its own (a loudness-2 button with no colour, a loud card) glows as well as taking the current
// tint. A box with a fill (tinted or loud) keeps it, so it can't show current by a tint, and
// shading the fill read as off or as hovered (owner, 2026-11-29). It lights up instead: a glow
// round it in its colour's ink, the brand's when it has none, dimmed under the pointer as a step
// towards off. The glow is an outer shadow on a see-through copy of the box's shape (::before), so
// it lights only round the box, never its fill or text, and leaves the box's own box-shadow to
// focus and depth. Each layer's spread is negative: its shape sits behind the box, so its brightest
// part is hidden and what shows past the edge is already soft, with no line at the edge. The ink
// part isn't inherited, so the copy takes it from the box. Placed against the box, as sl-over
// places a box; a box placed by layout (sl-over, sl-pin-*) keeps its own place, as sl-layout comes
// later. A parent that hides overflow (a scrolling bar) cuts the glow off.
const ON_GLOW = 'rgb(var(--sfx-ink-color, var(--sf-primary_ink))'
const litWhenOn = (loudness: string): RuleSpec[] =>
	ON_STATES.flatMap((state) => litWhen(state, loudness))
const litWhen = (state: string, loudness: string): RuleSpec[] => {
	const on: [string, ...string[]] = [state, loudness]
	const glow = (cssProperty: string, value: string): RuleSpec => ({
		classNames: on,
		pseudo: '::before',
		cssProperty,
		value,
	})
	return [
		{ classNames: on, cssProperty: 'position', value: 'relative' },
		glow('content', '""'),
		glow('position', 'absolute'),
		glow('inset', '0'),
		glow('border-radius', 'inherit'),
		glow('pointer-events', 'none'),
		glow('--sfx-ink-color', 'inherit'),
		glow(
			'box-shadow',
			`0 0 16px -3px ${ON_GLOW}), 0 0 32px -4px ${ON_GLOW} / 0.65), 0 0 56px -6px ${ON_GLOW} / 0.35)`,
		),
		{
			classNames: ['sf-on-hover', ...on],
			pseudo: '::before',
			cssProperty: 'opacity',
			value: '0.45',
		},
	]
}

// Layout primitives become query containers only when something inside them collapses.
// A container ignores its own content when sizing its width, so an unconditional
const ROOT_RULES: RuleSpec[] = [
	// Depth bundles — background + elevation cues.
	// --sfx-surface-color is set alongside background so sf-is-overlay can add alpha without
	// needing to know which surface token the depth chose.
	// depth-0: the page's surface, no elevation. Padded only by a size: no default, as a page
	// isn't padded unless asked.
	{
		classNames: ['sf-depth-0'],
		cssProperty: '--sfx-surface-color',
		value: 'var(--sf-surface_page)',
	},
	{
		classNames: ['sf-depth-0'],
		cssProperty: 'background',
		value: underFill('rgb(var(--sf-surface_page))'),
	},
	{
		classNames: ['sf-depth-0'],
		cssProperty: 'color',
		value: 'rgb(var(--sf-fg_primary))',
	},
	{ classNames: ['sf-depth-0'], cssProperty: 'padding', value: 'var(--sf-padding)' },

	// depth-1 to 3: raised off the page, white in light (DARK_RULES gives dark its steps).
	// depth-1: cards, wells — background + shadow + radius
	// Border is intentionally absent at the default level; flat themes add one by overriding
	// box-shadow to none and adding a border (BORDER) instead.
	{
		classNames: ['sf-depth-1'],
		cssProperty: '--sfx-surface-color',
		value: 'var(--sf-surface-0)',
	},
	{ classNames: ['sf-depth-1'], cssProperty: '--sfx-depth-radius', value: 'var(--sf-radius-2)' },
	{
		classNames: ['sf-depth-1'],
		cssProperty: 'background',
		value: underFill('rgb(var(--sf-surface-0))'),
	},
	{
		classNames: ['sf-depth-1'],
		cssProperty: 'color',
		value: 'rgb(var(--sf-fg_primary))',
	},
	{
		classNames: ['sf-depth-1'],
		cssProperty: 'box-shadow',
		value: 'var(--sf-shadow-md-offsetX) var(--sf-shadow-md-offsetY) var(--sf-shadow-md-blur) var(--sf-shadow-md-spread) var(--sf-shadow-color, var(--sf-shadow-md-color))',
	},
	{
		classNames: ['sf-depth-1'],
		cssProperty: '--sfx-depth-shadow',
		value: 'var(--sf-shadow-md-offsetX) var(--sf-shadow-md-offsetY) var(--sf-shadow-md-blur) var(--sf-shadow-md-spread) var(--sf-shadow-color, var(--sf-shadow-md-color))',
	},
	{ classNames: ['sf-depth-1'], cssProperty: 'border-radius', value: 'var(--sf-radius-2)' },
	// Surface classes both set --sf-padding (card-scale default) AND consume it. sf-size-*
	// worn on the same element overrides via cascade — same layer, same specificity, sf-size
	// wins through its cascadeOrder (MODIFIER_ORDER), which writes it after sf-depth-*.
	// Tight consumers (tooltips, drag handles, floating toolbars) opt in via sf-size-2xs /
	// sf-size-xs. Flush-content containers opt out via sf-flush. --sf-padding is not
	// inherited (reset.ts), so a box's padding never reaches what's inside it.
	{
		classNames: ['sf-depth-1'],
		cssProperty: '--sf-padding',
		value: 'var(--sf-spacing-md)',
	},
	{ classNames: ['sf-depth-1'], cssProperty: 'padding', value: 'var(--sf-padding)' },

	// depth-2: dropdowns, popovers — stronger shadow. A floating one's edge is floating's
	// (sf-is-overlay), not a depth's.
	{
		classNames: ['sf-depth-2'],
		cssProperty: '--sfx-surface-color',
		value: 'var(--sf-surface-0)',
	},
	{ classNames: ['sf-depth-2'], cssProperty: '--sfx-depth-radius', value: 'var(--sf-radius-2)' },
	{
		classNames: ['sf-depth-2'],
		cssProperty: 'background',
		value: underFill('rgb(var(--sf-surface-0))'),
	},
	{
		classNames: ['sf-depth-2'],
		cssProperty: 'color',
		value: 'rgb(var(--sf-fg_primary))',
	},
	{
		classNames: ['sf-depth-2'],
		cssProperty: 'box-shadow',
		value: 'var(--sf-shadow-lg-offsetX) var(--sf-shadow-lg-offsetY) var(--sf-shadow-lg-blur) var(--sf-shadow-lg-spread) var(--sf-shadow-color, var(--sf-shadow-lg-color))',
	},
	{
		classNames: ['sf-depth-2'],
		cssProperty: '--sfx-depth-shadow',
		value: 'var(--sf-shadow-lg-offsetX) var(--sf-shadow-lg-offsetY) var(--sf-shadow-lg-blur) var(--sf-shadow-lg-spread) var(--sf-shadow-color, var(--sf-shadow-lg-color))',
	},
	{ classNames: ['sf-depth-2'], cssProperty: 'border-radius', value: 'var(--sf-radius-2)' },
	{
		classNames: ['sf-depth-2'],
		cssProperty: '--sf-padding',
		value: 'var(--sf-spacing-md)',
	},
	{ classNames: ['sf-depth-2'], cssProperty: 'padding', value: 'var(--sf-padding)' },

	// depth-3: modals — strongest shadow
	{
		classNames: ['sf-depth-3'],
		cssProperty: '--sfx-surface-color',
		value: 'var(--sf-surface-0)',
	},
	{ classNames: ['sf-depth-3'], cssProperty: '--sfx-depth-radius', value: 'var(--sf-radius-2)' },
	{
		classNames: ['sf-depth-3'],
		cssProperty: 'background',
		value: underFill('rgb(var(--sf-surface-0))'),
	},
	{
		classNames: ['sf-depth-3'],
		cssProperty: 'color',
		value: 'rgb(var(--sf-fg_primary))',
	},
	{
		classNames: ['sf-depth-3'],
		cssProperty: 'box-shadow',
		value: 'var(--sf-shadow-xl-offsetX) var(--sf-shadow-xl-offsetY) var(--sf-shadow-xl-blur) var(--sf-shadow-xl-spread) var(--sf-shadow-color, var(--sf-shadow-xl-color))',
	},
	{
		classNames: ['sf-depth-3'],
		cssProperty: '--sfx-depth-shadow',
		value: 'var(--sf-shadow-xl-offsetX) var(--sf-shadow-xl-offsetY) var(--sf-shadow-xl-blur) var(--sf-shadow-xl-spread) var(--sf-shadow-color, var(--sf-shadow-xl-color))',
	},
	// Matches sf-depth-1/2 — chip-scale radius belongs to sf-chip, not depth.
	{ classNames: ['sf-depth-3'], cssProperty: 'border-radius', value: 'var(--sf-radius-2)' },
	{
		classNames: ['sf-depth-3'],
		cssProperty: '--sf-padding',
		value: 'var(--sf-spacing-md)',
	},
	{ classNames: ['sf-depth-3'], cssProperty: 'padding', value: 'var(--sf-padding)' },

	// Loudness bare rules — apply at any depth; compound selectors below refine per-surface
	// behaviour.
	// loudness-1: muted foreground (low-attention text/element). It sets its alpha, which a
	// colour's text doesn't read (fullWords). Border cleared so text-only tier has no visible
	// chrome. Pairs with sf-on-hover, which sets full alpha, for dim-at-rest, full-on-hover
	// pattern. Strong enough to read on every surface (docs/design-system/themes/root-theme/parts.md,
	// "Text parts").
	{ classNames: ['sf-loudness-1'], cssProperty: '--sfx-text-alpha', value: 'var(--sf-alpha-7)' },
	{
		classNames: ['sf-loudness-1'],
		cssProperty: 'color',
		value: 'rgb(from currentColor r g b / var(--sfx-text-alpha))',
	},
	{ classNames: ['sf-loudness-1'], cssProperty: 'border-color', value: 'transparent' },
	// A quiet icon is as quiet as quiet text, so a quiet icon button matches a quiet button with
	// text beside it (owner, 2026-11-30).

	// loudness-3 solid fill is button-only — see button.sf.sf-loudness-3 compound selector in the
	// element base style section. For depth-1 surfaces, loudness-3 means stronger shadow + border
	// (handled by sf-depth-1 × sf-loudness-3 compound selectors below).

	// Loudness × depth-1 compound selectors — loudness-2 is the default (shadow-md, no border); no
	// rule needed.
	{
		classNames: ['sf-depth-1', 'sf-loudness-3'],
		cssProperty: 'box-shadow',
		value: 'var(--sf-shadow-lg-offsetX) var(--sf-shadow-lg-offsetY) var(--sf-shadow-lg-blur) var(--sf-shadow-lg-spread) var(--sf-shadow-color, var(--sf-shadow-lg-color))',
	},
	{
		classNames: ['sf-depth-1', 'sf-loudness-3'],
		cssProperty: 'border',
		value: `1px solid ${BORDER}`,
	},
	{ classNames: ['sf-depth-1', 'sf-loudness-1'], cssProperty: 'box-shadow', value: 'none' },
	{
		classNames: ['sf-depth-1', 'sf-loudness-1'],
		cssProperty: 'border',
		value: `1px solid ${BORDER}`,
	},

	// sf-depth-1 × sf-variant-alt-1 — flat with border; visually distinct from the default
	// elevated card without carrying a semantic attention claim.
	{ classNames: ['sf-depth-1', 'sf-variant-alt-1'], cssProperty: 'box-shadow', value: 'none' },
	{
		classNames: ['sf-depth-1', 'sf-variant-alt-1'],
		cssProperty: 'border',
		value: `1px solid ${BORDER}`,
	},

	// Size bundles — this theme spends size on --sf-padding (read by the element that wears
	// the size; not inherited). Another theme could just as validly express size via border weight or
	// gap. Shape stays out of size — border-radius comes from the element's own rule (bare
	// <button>, <input>) or an explicit sf-radius-* utility, so a compact breadcrumb button
	// stays square while a pill icon-button opts in via sf-radius-3.
	{ classNames: ['sf-size-2xs'], cssProperty: '--sf-padding', value: 'var(--sf-spacing-2xs)' },
	{ classNames: ['sf-size-xs'], cssProperty: '--sf-padding', value: 'var(--sf-spacing-xs)' },
	{ classNames: ['sf-size-sm'], cssProperty: '--sf-padding', value: 'var(--sf-spacing-sm)' },
	{ classNames: ['sf-size-md'], cssProperty: '--sf-padding', value: 'var(--sf-spacing-md)' },
	{ classNames: ['sf-size-lg'], cssProperty: '--sf-padding', value: 'var(--sf-spacing-lg)' },
	{ classNames: ['sf-size-xl'], cssProperty: '--sf-padding', value: 'var(--sf-spacing-xl)' },

	// Heading — font-size + line-height
	{ classNames: ['sf-heading-1'], cssProperty: 'font-size', value: 'var(--sf-text-4xl)' },
	{
		classNames: ['sf-heading-1'],
		cssProperty: 'line-height',
		value: 'var(--sf-leading-tight)',
	},
	{ classNames: ['sf-heading-2'], cssProperty: 'font-size', value: 'var(--sf-text-2xl)' },
	{ classNames: ['sf-heading-2'], cssProperty: 'line-height', value: 'var(--sf-leading-snug)' },
	{ classNames: ['sf-heading-3'], cssProperty: 'font-size', value: 'var(--sf-text-xl)' },
	{ classNames: ['sf-heading-3'], cssProperty: 'line-height', value: 'var(--sf-leading-snug)' },

	// sl-scroll-x hides its scrollbar — the root theme's choice (compact rows, tables);
	// sl-scroll-y keeps native scrollbars. What each sl- class arranges is fixed CSS
	// (css/slLayout.ts); a theme's rules on sl- classes set looks only.
	{ classNames: ['sl-scroll-x'], cssProperty: 'scrollbar-width', value: 'none' },
	{
		classNames: ['sl-scroll-x'],
		pseudo: '::-webkit-scrollbar',
		cssProperty: 'display',
		value: 'none',
	},

	// Overflow context — mask-image applied to the scrolling element. How hidden content is
	// shown is the theme's; a control that scrolls is the component's.
	// Same-axis compound rules handle both-edges case at higher specificity.
	{
		classNames: ['sf-is-overflow-left'],
		cssProperty: 'mask-image',
		value: 'linear-gradient(to right, transparent, black 60px)',
	},
	{
		classNames: ['sf-is-overflow-right'],
		cssProperty: 'mask-image',
		value: 'linear-gradient(to left, transparent, black 60px)',
	},
	{
		classNames: ['sf-is-overflow-left', 'sf-is-overflow-right'],
		cssProperty: 'mask-image',
		value: 'linear-gradient(to right, transparent, black 60px, black calc(100% - 60px), transparent)',
	},
	{
		classNames: ['sf-is-overflow-top'],
		cssProperty: 'mask-image',
		value: 'linear-gradient(to bottom, transparent, black 60px)',
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		cssProperty: 'mask-image',
		value: 'linear-gradient(to top, transparent, black 60px)',
	},
	{
		classNames: ['sf-is-overflow-top', 'sf-is-overflow-bottom'],
		cssProperty: 'mask-image',
		value: 'linear-gradient(to bottom, transparent, black 60px, black calc(100% - 60px), transparent)',
	},

	// Edges that hold a pinned element drop their fade — the fade would cover the pinned
	// element, and the pinned element shows the hidden content itself (rules below).
	// Caveat: :has() also sees pinned elements inside nested scroll areas — see
	// docs/design-system/essentials/scroll-areas.md, "Caveat — nested scroll areas", "Theme
	// authors".
	{
		classNames: ['sf-is-overflow-right'],
		pseudo: ':has(.sl-pin-right)',
		cssProperty: 'mask-image',
		value: 'none',
	},
	{
		classNames: ['sf-is-overflow-left'],
		pseudo: ':has(.sl-pin-left)',
		cssProperty: 'mask-image',
		value: 'none',
	},
	{
		classNames: ['sf-is-overflow-left', 'sf-is-overflow-right'],
		pseudo: ':has(.sl-pin-right)',
		cssProperty: 'mask-image',
		value: 'linear-gradient(to right, transparent, black 60px)',
	},
	{
		classNames: ['sf-is-overflow-left', 'sf-is-overflow-right'],
		pseudo: ':has(.sl-pin-left)',
		cssProperty: 'mask-image',
		value: 'linear-gradient(to left, transparent, black 60px)',
	},
	{
		classNames: ['sf-is-overflow-left', 'sf-is-overflow-right'],
		pseudo: ':has(.sl-pin-left):has(.sl-pin-right)',
		cssProperty: 'mask-image',
		value: 'none',
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		pseudo: ':has(.sl-pin-bottom)',
		cssProperty: 'mask-image',
		value: 'none',
	},
	{
		classNames: ['sf-is-overflow-top'],
		pseudo: ':has(.sl-pin-top)',
		cssProperty: 'mask-image',
		value: 'none',
	},
	{
		classNames: ['sf-is-overflow-top', 'sf-is-overflow-bottom'],
		pseudo: ':has(.sl-pin-bottom)',
		cssProperty: 'mask-image',
		value: 'linear-gradient(to bottom, transparent, black 60px)',
	},
	{
		classNames: ['sf-is-overflow-top', 'sf-is-overflow-bottom'],
		pseudo: ':has(.sl-pin-top)',
		cssProperty: 'mask-image',
		value: 'linear-gradient(to top, transparent, black 60px)',
	},
	{
		classNames: ['sf-is-overflow-top', 'sf-is-overflow-bottom'],
		pseudo: ':has(.sl-pin-top):has(.sl-pin-bottom)',
		cssProperty: 'mask-image',
		value: 'none',
	},

	// Content passing under a pinned element — the pinned element turns opaque (nearest
	// depth surface via the --sfx-surface-color bridge) and a shadow strip sits just outside
	// it, exactly its height/width. Strips of adjacent pinned cells meet edge to edge, so a
	// pinned column reads as one continuous shadow (a per-cell box-shadow blurs past each
	// cell and doubles up at every row line). Same nested-scroll-area caveat as above.
	{
		classNames: ['sf-is-overflow-right'],
		pseudo: ' .sl-pin-right',
		cssProperty: 'background',
		value: underFill('rgb(var(--sfx-surface-color, var(--sf-surface_page)))'),
	},
	{
		classNames: ['sf-is-overflow-right'],
		pseudo: ' .sl-pin-right::after',
		cssProperty: 'content',
		value: "''",
	},
	{
		classNames: ['sf-is-overflow-right'],
		pseudo: ' .sl-pin-right::after',
		cssProperty: 'position',
		value: 'absolute',
	},
	{
		classNames: ['sf-is-overflow-right'],
		pseudo: ' .sl-pin-right::after',
		cssProperty: 'right',
		value: '100%',
	},
	{
		classNames: ['sf-is-overflow-right'],
		pseudo: ' .sl-pin-right::after',
		cssProperty: 'top',
		value: '0',
	},
	{
		classNames: ['sf-is-overflow-right'],
		pseudo: ' .sl-pin-right::after',
		cssProperty: 'bottom',
		value: '0',
	},
	{
		classNames: ['sf-is-overflow-right'],
		pseudo: ' .sl-pin-right::after',
		cssProperty: 'width',
		value: '12px',
	},
	{
		classNames: ['sf-is-overflow-right'],
		pseudo: ' .sl-pin-right::after',
		cssProperty: 'pointer-events',
		value: 'none',
	},
	{
		classNames: ['sf-is-overflow-right'],
		pseudo: ' .sl-pin-right::after',
		cssProperty: 'box-shadow',
		value: 'inset -10px 0 8px -8px rgb(var(--sf-shadow) / var(--sf-shadow-opacity))',
	},
	{
		classNames: ['sf-is-overflow-left'],
		pseudo: ' .sl-pin-left',
		cssProperty: 'background',
		value: underFill('rgb(var(--sfx-surface-color, var(--sf-surface_page)))'),
	},
	{
		classNames: ['sf-is-overflow-left'],
		pseudo: ' .sl-pin-left::after',
		cssProperty: 'content',
		value: "''",
	},
	{
		classNames: ['sf-is-overflow-left'],
		pseudo: ' .sl-pin-left::after',
		cssProperty: 'position',
		value: 'absolute',
	},
	{
		classNames: ['sf-is-overflow-left'],
		pseudo: ' .sl-pin-left::after',
		cssProperty: 'left',
		value: '100%',
	},
	{
		classNames: ['sf-is-overflow-left'],
		pseudo: ' .sl-pin-left::after',
		cssProperty: 'top',
		value: '0',
	},
	{
		classNames: ['sf-is-overflow-left'],
		pseudo: ' .sl-pin-left::after',
		cssProperty: 'bottom',
		value: '0',
	},
	{
		classNames: ['sf-is-overflow-left'],
		pseudo: ' .sl-pin-left::after',
		cssProperty: 'width',
		value: '12px',
	},
	{
		classNames: ['sf-is-overflow-left'],
		pseudo: ' .sl-pin-left::after',
		cssProperty: 'pointer-events',
		value: 'none',
	},
	{
		classNames: ['sf-is-overflow-left'],
		pseudo: ' .sl-pin-left::after',
		cssProperty: 'box-shadow',
		value: 'inset 10px 0 8px -8px rgb(var(--sf-shadow) / var(--sf-shadow-opacity))',
	},
	{
		classNames: ['sf-is-overflow-top'],
		pseudo: ' .sl-pin-top',
		cssProperty: 'background',
		value: underFill('rgb(var(--sfx-surface-color, var(--sf-surface_page)))'),
	},
	{
		classNames: ['sf-is-overflow-top'],
		pseudo: ' .sl-pin-top::after',
		cssProperty: 'content',
		value: "''",
	},
	{
		classNames: ['sf-is-overflow-top'],
		pseudo: ' .sl-pin-top::after',
		cssProperty: 'position',
		value: 'absolute',
	},
	{
		classNames: ['sf-is-overflow-top'],
		pseudo: ' .sl-pin-top::after',
		cssProperty: 'top',
		value: '100%',
	},
	{
		classNames: ['sf-is-overflow-top'],
		pseudo: ' .sl-pin-top::after',
		cssProperty: 'left',
		value: '0',
	},
	{
		classNames: ['sf-is-overflow-top'],
		pseudo: ' .sl-pin-top::after',
		cssProperty: 'right',
		value: '0',
	},
	{
		classNames: ['sf-is-overflow-top'],
		pseudo: ' .sl-pin-top::after',
		cssProperty: 'height',
		value: '12px',
	},
	{
		classNames: ['sf-is-overflow-top'],
		pseudo: ' .sl-pin-top::after',
		cssProperty: 'pointer-events',
		value: 'none',
	},
	{
		classNames: ['sf-is-overflow-top'],
		pseudo: ' .sl-pin-top::after',
		cssProperty: 'box-shadow',
		value: 'inset 0 10px 8px -8px rgb(var(--sf-shadow) / var(--sf-shadow-opacity))',
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		pseudo: ' .sl-pin-bottom',
		cssProperty: 'background',
		value: underFill('rgb(var(--sfx-surface-color, var(--sf-surface_page)))'),
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		pseudo: ' .sl-pin-bottom::after',
		cssProperty: 'content',
		value: "''",
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		pseudo: ' .sl-pin-bottom::after',
		cssProperty: 'position',
		value: 'absolute',
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		pseudo: ' .sl-pin-bottom::after',
		cssProperty: 'bottom',
		value: '100%',
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		pseudo: ' .sl-pin-bottom::after',
		cssProperty: 'left',
		value: '0',
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		pseudo: ' .sl-pin-bottom::after',
		cssProperty: 'right',
		value: '0',
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		pseudo: ' .sl-pin-bottom::after',
		cssProperty: 'height',
		value: '12px',
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		pseudo: ' .sl-pin-bottom::after',
		cssProperty: 'pointer-events',
		value: 'none',
	},
	{
		classNames: ['sf-is-overflow-bottom'],
		pseudo: ' .sl-pin-bottom::after',
		cssProperty: 'box-shadow',
		value: 'inset 0 -10px 8px -8px rgb(var(--sf-shadow) / var(--sf-shadow-opacity))',
	},

	// Framed scroll area with hidden content on a side — an arrow on that edge, drawn on the
	// frame so the fade (a mask on the scroll area) doesn't hide it. Horizontal only until a
	// framed sl-scroll-y exists. Edges holding a pinned element drop the arrow, as they drop
	// the fade. These are looks, but a rule's only class sets its layer, so they sit in
	// sl-layout; nothing else styles a frame's own ::before/::after. The shown/dropped rules
	// name the scroll area in full so they outrank the hidden base (0-3-1 / 0-4-1 over 0-2-1).
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'content',
		value: "''",
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'position',
		value: 'absolute',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'top',
		value: '50%',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'transform',
		value: 'translateY(-50%)',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'left',
		value: 'var(--sf-spacing-xs)',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'width',
		value: '0',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'height',
		value: '0',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'border-top',
		value: '4px solid transparent',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'border-bottom',
		value: '4px solid transparent',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'border-right',
		value: '5px solid rgb(var(--sf-fg_primary) / var(--sf-alpha-5))',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'pointer-events',
		value: 'none',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'opacity',
		value: '0',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'transition',
		value: 'opacity 0.15s ease',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::before',
		cssProperty: 'z-index',
		value: '1',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'content',
		value: "''",
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'position',
		value: 'absolute',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'top',
		value: '50%',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'transform',
		value: 'translateY(-50%)',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'right',
		value: 'var(--sf-spacing-xs)',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'width',
		value: '0',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'height',
		value: '0',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'border-top',
		value: '4px solid transparent',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'border-bottom',
		value: '4px solid transparent',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'border-left',
		value: '5px solid rgb(var(--sf-fg_primary) / var(--sf-alpha-5))',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'pointer-events',
		value: 'none',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'opacity',
		value: '0',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'transition',
		value: 'opacity 0.15s ease',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x)::after',
		cssProperty: 'z-index',
		value: '1',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x.sf-is-overflow-left)::before',
		cssProperty: 'opacity',
		value: '1',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x.sf-is-overflow-right)::after',
		cssProperty: 'opacity',
		value: '1',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x.sf-is-overflow-left .sl-pin-left)::before',
		cssProperty: 'opacity',
		value: '0',
	},
	{
		classNames: ['sl-scroll-frame'],
		pseudo: ':has(> .sl-scroll-x.sf-is-overflow-right .sl-pin-right)::after',
		cssProperty: 'opacity',
		value: '0',
	},

	// Overlay context — reads --sfx-surface-color (bridge variable set by each depth bundle) so one
	// bare rule works at any depth without duplicating colour knowledge. Theme can add a compound
	// selector (e.g. sf-depth-3.sf-is-overlay) to override for specific depths where different
	// treatment is needed.
	// A context changes a box's surface, never its fill
	// (docs/design-system/themes/root-theme/parts.md, "Fill parts"). Solid, so what it floats over
	// doesn't show through (docs/design-system/themes/root-theme/README.md, "Floating boxes").
	{
		classNames: ['sf-is-overlay'],
		cssProperty: 'background',
		value: underFill(FLOATING_SURFACE),
	},
	// A surface that floats (a depth, floating) has an edge, as it can sit over a surface its own
	// colour (a white menu on a white card); what floats with no surface of its own, a caption or a
	// badge, has none. A border, so it takes the place of a box's own (a floating button's) rather
	// than adding a second; a tint keeps its coloured one.
	...(['1', '2', '3'] as const).map((depth): RuleSpec => ({
		classNames: [`sf-depth-${depth}`, 'sf-is-overlay'],
		cssProperty: 'border',
		value: `1px solid var(--sfx-fill-border-color, ${BORDER})`,
	})),

	// Sticky context: a stuck bar's edge is a line under it and a soft shadow below, in place of
	// the depth's all-round shadow, so it lifts off what scrolls under it
	// (docs/design-system/themes/root-theme/README.md, "Stuck bars"). Edge treatment is the theme's.
	{ classNames: ['sf-is-sticky'], cssProperty: 'box-shadow', value: STUCK_SHADOW },
	// A box flush with the screen's edge on both sides is a full-bleed box, part of the page's
	// surface, not lifted off it, so it has no shadow; one flush on one side (a side panel) keeps its
	// open side's. A stuck bar keeps its stuck shadow, as it lifts off what scrolls under it
	// (docs/design-system/themes/root-theme/README.md, "Full-bleed boxes").
	{
		classNames: ['sf-is-edge-left', 'sf-is-edge-right'],
		cssProperty: 'box-shadow',
		value: 'none',
	},
	{
		classNames: ['sf-is-edge-left', 'sf-is-edge-right', 'sf-is-sticky'],
		cssProperty: 'box-shadow',
		value: STUCK_SHADOW,
	},
	{
		classNames: ['sf-is-sticky'],
		cssProperty: 'border-bottom',
		value: `1px solid ${BORDER}`,
	},

	// Contained context — element sits inside a container that already sets it apart.
	// Default treatment: drop its own surface (background, border), never a fill or a tint's border
	// (docs/design-system/themes/root-theme/parts.md, "Fill parts"). Theme is free to override
	// with a subtler treatment (reduced padding, muted colour, etc.). Element-agnostic — fires
	// on any tag that would otherwise draw its own container.
	// sf-is-nested — repeated at each level, so the look adds up by itself: a guide line on
	// the start edge, level with the parent's edge, and the content a step off the line.
	// Deeper levels draw their own line a step in. Never a depth step.
	{
		classNames: ['sf-is-nested'],
		cssProperty: 'border-inline-start',
		value: `var(--sf-stroke-2) solid ${BORDER}`,
	},
	{
		classNames: ['sf-is-nested'],
		cssProperty: 'padding-inline-start',
		value: 'var(--sf-spacing-xs)',
	},
	{ classNames: ['sf-is-contained'], cssProperty: 'background', value: underFill('none') },
	{
		classNames: ['sf-is-contained'],
		cssProperty: 'border-color',
		value: 'var(--sfx-fill-border-color, transparent)',
	},
	// A contained field with a focus look, typed in: a tint of its text's colour, as hover's but
	// stronger, so it shows on any surface, the page's own included; no edge, as contained has none,
	// and no ring (docs/design-system/themes/root-theme/parts.md, "A contained field shows focus as a
	// field"). A state rule, so hover doesn't take its place while typing.
	...(
		[
			['background', underFill('rgb(from currentColor r g b / var(--sf-alpha-2))')],
			['--sfx-ring-alpha', '0'],
		] as const
	).map(([cssProperty, value]): RuleSpec => ({
		classNames: ['sf-field', 'sf-is-contained', 'sf-on-focus'],
		cssProperty,
		value,
	})),
	// A field typed into shows focus with its cursor, not the ring, as browsers show focus on one
	// clicked as well as tabbed to (docs/design-system/themes/root-theme/parts.md, "A field typed into
	// shows focus with its cursor"). Not a select: it has no cursor, and a click doesn't show its
	// ring. A quiet one's text is at full alpha while typed in, as it's what's being
	// written (owner, 2026-11-27); quiet named here, so the rule is in quiet's layer and wins.
	...(['input', 'textarea'] as const).flatMap((elementSelector): RuleSpec[] => [
		{
			elementSelector,
			classNames: ['sf-field'],
			pseudo: ':focus-visible',
			cssProperty: '--sfx-ring-alpha',
			value: '0',
		},
		{
			elementSelector,
			classNames: ['sf-field', 'sf-loudness-1'],
			pseudo: ':focus-visible',
			cssProperty: '--sfx-text-alpha',
			value: '1',
		},
	]),
	{ classNames: ['sf-is-loading'], cssProperty: 'cursor', value: 'progress' },
	// A busy button stays focusable (so it isn't disabled); it dims like a disabled one.
	{ classNames: ['sf-is-loading'], cssProperty: 'opacity', value: '0.4' },
	// An error or warning shows with the line alone, fields too: dashed for an error, dotted for a
	// warning, so it doesn't rest on colour alone. The line lies wholly inside the box, over its
	// edge, so a box that scrolls can't cut it off and it never meets a neighbour (owner,
	// 2026-11-29; standing outside, it was cut off in a scrolling popover). A field's own edge goes
	// clear under it, so the gaps between dashes are empty; it keeps its width, so nothing moves.
	// Any other edge (a Card's, an author's border) stays as it is.
	...(
		[
			['sf-is-error', 'var(--sf-danger_ink)', 'dashed'],
			['sf-is-warning', 'var(--sf-warning_ink)', 'dotted'],
		] as const
	).flatMap(([state, color, style]): RuleSpec[] => [
		{ classNames: [state], cssProperty: '--sfx-line-color', value: color },
		{ classNames: [state], cssProperty: '--sfx-line-style', value: style },
		{ classNames: [state], cssProperty: '--sfx-line-gap', value: `calc(0px - ${LINE_WIDTH})` },
		...drawsLine([state]),
		{ classNames: ['sf-field', state], cssProperty: 'border-color', value: 'transparent' },
	]),
	// sf-is-contained × sf-is-overlay — contained wins over the overlay's surface and edge
	// (alphabetical emission order would let sf-is-overlay win at equal specificity).
	{
		classNames: ['sf-is-contained', 'sf-is-overlay'],
		cssProperty: 'background',
		value: underFill('none'),
	},
	{
		classNames: ['sf-is-contained', 'sf-is-overlay'],
		cssProperty: 'border-color',
		value: 'var(--sfx-fill-border-color, transparent)',
	},
	// sf-is-overlay × sf-loudness-2 × sf-variant-* — a floating tint gets its depth's shadow back
	// (a tinted box in a card is flat; a floating one isn't). It keeps its fill as any box does.
	...(['featured', 'primary', 'danger', 'warning', 'success', 'info'] as const).map(
		(variant): RuleSpec => ({
			classNames: ['sf-is-overlay', 'sf-loudness-2', `sf-variant-${variant}`],
			cssProperty: 'box-shadow',
			value: 'var(--sfx-depth-shadow, none)',
		}),
	),
	// sf-is-contained × sf-boundary-right — contained element that still marks a directional
	// boundary (e.g. a toolbar slot handle with a right separator). sf-is-contained zeros
	// border-color; this compound selector restores the right side at higher specificity (2 vs 1
	// class).
	{
		classNames: ['sf-is-contained', 'sf-boundary-right'],
		cssProperty: 'border-right-color',
		value: BORDER,
	},

	// Flush context — drops any padding the theme gives a surface. sf-context layer beats
	// sf-bundle's `padding: var(--sf-padding)` on sf-depth-*. --sf-padding also zeroed, since
	// a surface that's also an sl-inset takes its margins from it (css/slLayout.ts).
	{ classNames: ['sf-flush'], cssProperty: '--sf-padding', value: '0' },
	{ classNames: ['sf-flush'], cssProperty: 'padding', value: '0' },

	// Viewport-edge context — zero the corners that touch the boundary (specificity 0-1-0).
	// Three-side panel patterns restore the open-side corners via compound rules (0-3-0)
	// that read --sfx-depth-radius so they don't need to know which depth the element carries.
	{ classNames: ['sf-is-edge-top'], cssProperty: 'border-top-left-radius', value: '0' },
	{ classNames: ['sf-is-edge-top'], cssProperty: 'border-top-right-radius', value: '0' },
	{ classNames: ['sf-is-edge-right'], cssProperty: 'border-top-right-radius', value: '0' },
	{ classNames: ['sf-is-edge-right'], cssProperty: 'border-bottom-right-radius', value: '0' },
	{ classNames: ['sf-is-edge-bottom'], cssProperty: 'border-bottom-right-radius', value: '0' },
	{ classNames: ['sf-is-edge-bottom'], cssProperty: 'border-bottom-left-radius', value: '0' },
	{ classNames: ['sf-is-edge-left'], cssProperty: 'border-top-left-radius', value: '0' },
	{ classNames: ['sf-is-edge-left'], cssProperty: 'border-bottom-left-radius', value: '0' },
	// Right panel (flush top+right+bottom): all four corners touch an edge, but the left
	// corners are the "opening" side — restore them from the depth bundle's bridge variable.
	{
		classNames: ['sf-is-edge-top', 'sf-is-edge-right', 'sf-is-edge-bottom'],
		cssProperty: 'border-top-left-radius',
		value: 'var(--sfx-depth-radius, 0)',
	},
	{
		classNames: ['sf-is-edge-top', 'sf-is-edge-right', 'sf-is-edge-bottom'],
		cssProperty: 'border-bottom-left-radius',
		value: 'var(--sfx-depth-radius, 0)',
	},
	// Left panel (flush top+left+bottom): mirror — restore right corners.
	{
		classNames: ['sf-is-edge-top', 'sf-is-edge-left', 'sf-is-edge-bottom'],
		cssProperty: 'border-top-right-radius',
		value: 'var(--sfx-depth-radius, 0)',
	},
	{
		classNames: ['sf-is-edge-top', 'sf-is-edge-left', 'sf-is-edge-bottom'],
		cssProperty: 'border-bottom-right-radius',
		value: 'var(--sfx-depth-radius, 0)',
	},

	// Variants — semantic colour only: each sets its text, at full alpha even when quiet
	// (fullWords). Fill weight comes from loudness × variant compound selectors below. Bare variant
	// with no loudness class = coloured text, no fill. Each also sets the colour its tint is made
	// from and its ink, which current and selected read
	// (docs/design-system/themes/root-theme/parts.md, "Fill parts").
	...COLOURS.flatMap(([variant, role]): RuleSpec[] => [
		...fullWords({ classNames: [`sf-variant-${variant}`] }, colourWords(role)),
		{
			classNames: [`sf-variant-${variant}`],
			cssProperty: '--sfx-tint-color',
			value: `var(--sf-${role})`,
		},
		{
			classNames: [`sf-variant-${variant}`],
			cssProperty: '--sfx-ink-color',
			value: `var(--sf-${role}_ink)`,
		},
		// An icon is drawn, not read, so a coloured one is its colour's ink, like the logo and the
		// switch: the colour's text, mixed with the text colour, looked grey beside them in light
		// and paler in dark (owner, 2026-11-29). A box holding only an icon (it wears sf-icon) is
		// drawn the same way; an icon in a line of text keeps the text's colour.
		...fullWords(
			{ classNames: ['sf-icon', `sf-variant-${variant}`] },
			`rgb(var(--sf-${role}_ink))`,
		),
	]),

	// Loudness-2 × variant: a tint (tintRules) + a border in the colour's ink, which reaches 3:1 on
	// the page (a border faded towards white vanished on the grey page), no shadow. Every colour
	// keeps the surrounding text colour: the tint and edge say the colour, so a featured card's copy
	// or a warning box's message reads as ordinary text, well past 4.5:1 where coloured text on a
	// tint fell short (owner, 2026-11-29). Current and selected give it its colour's text.
	...tintRules('--sf-surface-0'),
	...COLOURS.flatMap(([variant, role]): RuleSpec[] => [
		{
			classNames: ['sf-loudness-2', `sf-variant-${variant}`],
			cssProperty: 'background',
			value: 'var(--sfx-fill-color)',
		},
		...fillBorder(
			{ classNames: ['sf-loudness-2', `sf-variant-${variant}`] },
			`rgb(var(--sf-${role}_ink))`,
		),
		{
			classNames: ['sf-loudness-2', `sf-variant-${variant}`],
			cssProperty: 'box-shadow',
			value: 'none',
		},
		{
			classNames: ['sf-loudness-2', `sf-variant-${variant}`],
			cssProperty: 'color',
			value: 'inherit',
		},
	]),

	// Loudness-3 × variant: solid fill + that colour's fg_on_* text. A fill doesn't change the
	// font weight, as a plain loud button's doesn't: its text passes at normal weight (white on
	// blue, the lowest, 5.17:1; owner, 2026-11-29). A loud span is still bold, as loud text.
	...COLOURS.flatMap(([variant, role]): RuleSpec[] => {
		const loud: RuleSelector = { classNames: ['sf-loudness-3', `sf-variant-${variant}`] }
		return [
			...fill(loud, `rgb(var(--sf-${role}))`),
			...words(loud, `rgb(var(--sf-fg_on_${role}))`),
		]
	}),

	// Boundary — content separation signal; one rule per edge + shorthand composites.
	// Theme decides the full treatment; default is a 1px themed border.
	// sf-divide-* targets children via the pseudo field (> * + *).
	{
		classNames: ['sf-boundary-top'],
		cssProperty: 'border-top',
		value: `1px solid ${BORDER}`,
	},
	{
		classNames: ['sf-boundary-bottom'],
		cssProperty: 'border-bottom',
		value: `1px solid ${BORDER}`,
	},
	{
		classNames: ['sf-boundary-left'],
		cssProperty: 'border-left',
		value: `1px solid ${BORDER}`,
	},
	{
		classNames: ['sf-boundary-right'],
		cssProperty: 'border-right',
		value: `1px solid ${BORDER}`,
	},
	{
		classNames: ['sf-boundary-x'],
		cssProperty: 'border-left',
		value: `1px solid ${BORDER}`,
	},
	{
		classNames: ['sf-boundary-x'],
		cssProperty: 'border-right',
		value: `1px solid ${BORDER}`,
	},
	{
		classNames: ['sf-boundary-y'],
		cssProperty: 'border-top',
		value: `1px solid ${BORDER}`,
	},
	{
		classNames: ['sf-boundary-y'],
		cssProperty: 'border-bottom',
		value: `1px solid ${BORDER}`,
	},
	{
		classNames: ['sf-boundary'],
		cssProperty: 'border',
		value: `1px solid ${BORDER}`,
	},
	{
		classNames: ['sf-divide-y'],
		pseudo: ' > * + *',
		cssProperty: 'border-top',
		value: `1px solid ${BORDER}`,
	},
	{
		classNames: ['sf-divide-x'],
		pseudo: ' > * + *',
		cssProperty: 'border-left',
		value: `1px solid ${BORDER}`,
	},

	// Hover state — the text at full alpha (undoing quiet), in its own colour, and a subtle fill in
	// it, so a coloured thing gets a tint in its colour. It sets the alpha rather than the text's
	// colour, as resetting that took every colour's away
	// (docs/design-system/themes/root-theme/parts.md, "Text parts").
	{ classNames: ['sf-on-hover'], cssProperty: '--sfx-text-alpha', value: '1' },
	// Under the pointer and pressed, coloured text steps a quarter of the way towards the text
	// colour, so it keeps 4.5:1 on the tint (at full colour light's green fell to 3.60:1 pressed,
	// dark's blue 3.22:1), and colours keep their full strength at rest. A plain thing that's
	// current has the brand's text, so it steps towards how it looks off. The step is inherited, so
	// a coloured count inside a button steps with it. Accepted: dark's red and blue pressed on a
	// menu or modal, 4.07 and 3.82:1, as the tint is made from the text and lightens with it
	// (owner, 2026-12-03).
	...(['sf-on-hover', 'sf-on-active'] as const).map((state): RuleSpec => ({
		classNames: [state],
		cssProperty: '--sfx-text-step',
		value: HOVER_STEP,
	})),
	{ classNames: ['sf-on-hover'], cssProperty: 'background', value: HOVER_TINT },
	// A floating box keeps its surface under the tint, as what it floats over would show through
	// the tint alone; one contained in another (the drag handle in the toolbar's slot) has none.
	{
		classNames: ['sf-is-overlay', 'sf-on-hover'],
		cssProperty: 'background',
		value: `linear-gradient(${HOVER_TINT} 0 0), ${FLOATING_SURFACE}`,
	},
	{
		classNames: ['sf-is-contained', 'sf-is-overlay', 'sf-on-hover'],
		cssProperty: 'background',
		value: HOVER_TINT,
	},

	// A control that is busy and also natively disabled (hand-written markup; SfButton never
	// disables while busy) keeps the busy cursor rather than "not allowed".
	{ classNames: ['sf-on-disabled', 'sf-is-loading'], cssProperty: 'cursor', value: 'progress' },

	// Hover × loudness-2 — one step past the resting tint, so the hover still shows.
	{
		classNames: ['sf-on-hover', 'sf-loudness-2'],
		cssProperty: 'background',
		value: 'rgb(from currentColor r g b / var(--sf-alpha-2))',
	},

	// Pressed — one step past hover. sf-on-active wins ties with sf-on-hover (cascadeOrder),
	// so each compound selector here beats its hover twin while the pointer is down.
	{
		classNames: ['sf-on-active'],
		cssProperty: 'background',
		value: 'rgb(from currentColor r g b / var(--sf-alpha-2))',
	},
	{
		classNames: ['sf-on-active', 'sf-loudness-2'],
		cssProperty: 'background',
		value: 'rgb(from currentColor r g b / var(--sf-alpha-3))',
	},

	// Hover × loudness-3 — darken the solid fill rather than overlaying fg_primary tint.
	// Three-class compound selectors (0-3-0) beat two-class hover × variant (0-2-0) in sf-state
	// layer.
	// Under the pointer a loud thing is dark, so its text is its fill's, or light where it has
	// no fill of its own (an author's loud link).
	{
		classNames: ['sf-on-hover', 'sf-loudness-3'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-fg_primary) / 0.85)',
	},
	{
		classNames: ['sf-on-hover', 'sf-loudness-3'],
		cssProperty: 'color',
		value: 'var(--sfx-text-color, rgb(var(--sf-fg_inverted)))',
	},
	{
		classNames: ['sf-on-hover', 'sf-loudness-3', 'sf-variant-warning'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-warning) / 0.85)',
	},
	{
		classNames: ['sf-on-hover', 'sf-loudness-3', 'sf-variant-success'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-success) / 0.85)',
	},
	{
		classNames: ['sf-on-hover', 'sf-loudness-3', 'sf-variant-info'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-info) / 0.85)',
	},
	// Pressing a solid fill goes a step further than hover; the fill stays solid enough
	// for its text.
	{
		classNames: ['sf-on-active', 'sf-loudness-3'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-fg_primary) / 0.7)',
	},
	{
		classNames: ['sf-on-active', 'sf-loudness-3', 'sf-variant-featured'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-primary) / 0.7)',
	},
	{
		classNames: ['sf-on-active', 'sf-loudness-3', 'sf-variant-primary'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-primary) / 0.7)',
	},
	{
		classNames: ['sf-on-active', 'sf-loudness-3', 'sf-variant-danger'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-danger) / 0.7)',
	},
	{
		classNames: ['sf-on-active', 'sf-loudness-3', 'sf-variant-warning'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-warning) / 0.7)',
	},
	{
		classNames: ['sf-on-active', 'sf-loudness-3', 'sf-variant-success'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-success) / 0.7)',
	},
	{
		classNames: ['sf-on-active', 'sf-loudness-3', 'sf-variant-info'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-info) / 0.7)',
	},
	{
		classNames: ['sf-on-hover', 'sf-loudness-3', 'sf-variant-featured'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-primary) / 0.85)',
	},
	{
		classNames: ['sf-on-hover', 'sf-loudness-3', 'sf-variant-primary'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-primary) / 0.85)',
	},
	{
		classNames: ['sf-on-hover', 'sf-loudness-3', 'sf-variant-danger'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-danger) / 0.85)',
	},

	// Hover × drag-handle — icon takes the brand ink; border stays themed (subtle hover signal).
	// Bare sf-on-hover rule already provides the fg_primary/alpha-1 background tint.
	{
		classNames: ['sf-drag-handle', 'sf-on-hover'],
		cssProperty: 'color',
		value: 'rgb(var(--sf-primary_ink))',
	},

	// Dragging state — primary accent throughout; tinted fill signals actively engaged.
	{
		classNames: ['sf-drag-handle', 'sf-on-dragging'],
		cssProperty: 'color',
		value: 'rgb(var(--sf-primary_ink))',
	},
	{
		classNames: ['sf-drag-handle', 'sf-on-dragging'],
		cssProperty: 'border-color',
		value: 'rgb(var(--sf-primary_ink))',
	},
	{
		classNames: ['sf-drag-handle', 'sf-on-dragging'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-primary) / var(--sf-alpha-1))',
	},
	// Dragging × contained — suppress the full-border primary; only right separator shows.
	{
		classNames: ['sf-drag-handle', 'sf-is-contained', 'sf-on-dragging'],
		cssProperty: 'border-color',
		value: 'transparent',
	},
	{
		classNames: ['sf-drag-handle', 'sf-is-contained', 'sf-on-dragging'],
		cssProperty: 'border-right-color',
		value: BORDER,
	},

	// Disabled state — dim + not-allowed cursor for interactive controls.
	// Vocabulary pseudo is :disabled so the class only fires on form elements
	// in their native disabled state (matches how sf-on-hover fires on :hover).
	{ classNames: ['sf-on-disabled'], cssProperty: 'opacity', value: '0.4' },
	{ classNames: ['sf-on-disabled'], cssProperty: 'cursor', value: 'not-allowed' },

	// Disabled appearance written by the author — class alone fires, no pseudo. Element remains
	// interactive (no cursor change). Use for muted-but-clickable elements at any loudness tier.
	{ classNames: ['sf-is-disabled'], cssProperty: 'opacity', value: '0.4' },

	// Targeted makes the line wide and faint, in whatever colour it has, so a targeted block with
	// an error keeps its dashes and colour.
	{
		classNames: ['sf-on-targeted'],
		cssProperty: '--sfx-line-width',
		value: 'var(--sf-stroke-3)',
	},
	{
		classNames: ['sf-on-targeted'],
		cssProperty: '--sfx-line-alpha',
		value: 'var(--sf-alpha-5)',
	},
	...drawsLine(['sf-on-targeted']),

	// Current, and selected, which looks the same (ON_STATES) — a toolbar toggle, the breadcrumb's
	// leaf, a keyboard-highlighted menu item, a selected size. The text is the element's own, else
	// the brand's. The tint (tintRules) and the edge are its colour's, else the brand's: the tint as
	// a tinted box's, so a current button and a box in its colour match, and the edge in the ink,
	// as every coloured edge is. Current never takes a fill away, as a context never does: a loud
	// or tinted box keeps its fill, its text and its fill's edge, and lights up instead
	// (litWhenOn).
	...ON_STATES.flatMap((on): RuleSpec[] => [
		{
			classNames: [on],
			cssProperty: 'border-color',
			value: 'var(--sfx-fill-border-color, rgb(var(--sfx-ink-color, var(--sf-primary_ink))))',
		},
		{ classNames: [on], cssProperty: 'color', value: `var(--sfx-text-color, ${BRAND_WORDS})` },
		// Hover says the text again: hover × loudness-3 is as strong and sorts before it in the
		// stylesheet, and on its own would give a loud link with no fill light text on this tint.
		{
			classNames: ['sf-on-hover', on],
			cssProperty: 'color',
			value: `var(--sfx-text-color, ${BRAND_WORDS})`,
		},
	]),
	...litWhenOn('sf-loudness-2'),
	...litWhenOn('sf-loudness-3'),

	// Ancestor state: the brand's text, no fill. Reads as "on the trail to current"; the
	// current item has the same text in a tinted box, other items the text colour. Full
	// alpha, as faded lilac can't be read (1.53:1 on the light header).
	// Nav sidebars, breadcrumb non-leaf segments.
	{
		classNames: ['sf-on-ancestor'],
		cssProperty: 'color',
		value: BRAND_WORDS,
	},

	// ─── Content-type markers ─────────────────────────────────────────────────
	// sf-icon: line-height:1 removes bleed so padding drives vertical spacing. How large an icon is
	// drawn is the --sf-icon_scale token's, not a font-size here: a box holding only an icon or
	// picture wears sf-icon too.
	{ classNames: ['sf-icon'], cssProperty: 'line-height', value: '1' },

	// sf-single-line: removes the half-leading that inflates apparent vertical spacing
	// when padding is tight. Applied to any element whose content is definitionally one
	// line — breadcrumb segments, inline labels, count chips.
	{ classNames: ['sf-single-line'], cssProperty: 'line-height', value: '1' },

	// sf-text-block: compact leading for non-semantic text wrappers (tooltip, label,
	// badge). Works for 1..N lines — tight enough that padding isn't dominated by
	// half-leading at small sizes, loose enough that wrapped text stays readable.
	// Theme can add compound selectors with sf-text-* / sf-size-* to tune pairs.
	{ classNames: ['sf-text-block'], cssProperty: 'line-height', value: 'var(--sf-leading-tight)' },

	// A box of text (wordPadding): each control's padding, and a depth's when it holds text (a
	// depth's padding is in sf-bundle, which beats the controls').
	...WORD_CONTROLS.flatMap(([selector, unset]) =>
		wordPadding({ ...selector, pseudo: WORDS_ONLY }, unset),
	),
	...(['sf-depth-0', 'sf-depth-1', 'sf-depth-2', 'sf-depth-3'] as const).flatMap((depth) =>
		wordPadding({ classNames: [depth], pseudo: WORDS_IN_DEPTH }, NONE_UNSET),
	),

	// sf-drag-handle: dim icon at rest, as quiet as a quiet icon (quiet text's alpha); its edge
	// is floating's. Hover/drag state compound selectors below in sf-state layer override the
	// active treatment.
	{
		classNames: ['sf-drag-handle'],
		cssProperty: 'color',
		value: 'rgb(from currentColor r g b / var(--sf-alpha-7))',
	},
	// A depth sets the text colour; a drag handle on one stays dim.
	{
		classNames: ['sf-drag-handle', 'sf-depth-1'],
		cssProperty: 'color',
		value: 'rgb(from currentColor r g b / var(--sf-alpha-7))',
	},
	{
		classNames: ['sf-drag-handle', 'sf-depth-2'],
		cssProperty: 'color',
		value: 'rgb(from currentColor r g b / var(--sf-alpha-7))',
	},
	{
		classNames: ['sf-drag-handle', 'sf-depth-3'],
		cssProperty: 'color',
		value: 'rgb(from currentColor r g b / var(--sf-alpha-7))',
	},
	// sf-drag-handle × sf-is-contained — sits in toolbar slot; drops its shadow. Its hover tint
	// keeps the round corners on the toolbar's outside and is square at its end, against the
	// slot's dividing line. sf-is-contained already zeros border-color.
	{ classNames: ['sf-drag-handle', 'sf-is-contained'], cssProperty: 'box-shadow', value: 'none' },
	{
		classNames: ['sf-drag-handle', 'sf-is-contained'],
		cssProperty: 'border-start-end-radius',
		value: '0',
	},
	{
		classNames: ['sf-drag-handle', 'sf-is-contained'],
		cssProperty: 'border-end-end-radius',
		value: '0',
	},

	// ─── Button element ───────────────────────────────────────────────────────
	// Base style scoped to button.sf (the `sf` class) — third-party buttons are
	// unaffected. Written to sf-element (below sf-bundle) so bundles/variants/states layered
	// on top win predictably. Border gives the base style a visible ghost look;
	// sf-is-contained clears it (sf-context > sf-element); sf-loudness-1 also clears it.
	{
		elementSelector: 'button',
		classNames: ['sf'],
		cssProperty: 'border-radius',
		value: 'var(--sf-radius-2)',
	},
	// Control-scale default (a button with no size is a normal button, not card-sized);
	// sf-size-* on the same button overrides it (later layer).
	{
		elementSelector: 'button',
		classNames: ['sf'],
		cssProperty: '--sf-padding',
		value: 'var(--sf-spacing-xs)',
	},
	{
		elementSelector: 'button',
		classNames: ['sf'],
		cssProperty: 'padding',
		value: 'var(--sf-padding)',
	},
	// A pointer shows it can be pressed; disabled (not-allowed) and busy (progress) override it.
	{ elementSelector: 'button', classNames: ['sf'], cssProperty: 'cursor', value: 'pointer' },
	// Inherit typography but not line-height — same reasoning as sf-field above.
	{ elementSelector: 'button', classNames: ['sf'], cssProperty: 'font-family', value: 'inherit' },
	{ elementSelector: 'button', classNames: ['sf'], cssProperty: 'font-size', value: 'inherit' },
	{ elementSelector: 'button', classNames: ['sf'], cssProperty: 'font-weight', value: 'inherit' },
	{
		elementSelector: 'button',
		classNames: ['sf'],
		cssProperty: 'border',
		value: '1px solid rgb(var(--sf-fg_primary) / var(--sf-alpha-3))',
	},
	{
		elementSelector: 'button',
		classNames: ['sf', 'sf-is-overlay'],
		cssProperty: 'border-radius',
		value: 'var(--sf-radius-3)',
	},

	// ─── Anchor element ───────────────────────────────────────────────────────
	// a.sf is the theme's text-link look: it reads as a link wherever it sits.
	...(
		[
			['color', BRAND_WORDS],
			['text-decoration', 'underline'],
		] as const
	).map(([cssProperty, value]): RuleSpec => ({
		elementSelector: 'a',
		classNames: ['sf'],
		cssProperty,
		value,
	})),
	// a.sf-button is a link drawn as a button, with button.sf's look when it wears the same size,
	// loudness and state classes; it reads as a button wherever it sits, inside text too, and
	// loudness and variant classes set its colour. It wears sf too, which sf-button's cascade order
	// beats. inline-block, as an inline box ignores its vertical padding.
	{ elementSelector: 'a', classNames: ['sf-button'], cssProperty: 'color', value: 'inherit' },
	{
		elementSelector: 'a',
		classNames: ['sf-button'],
		cssProperty: 'text-decoration',
		value: 'none',
	},
	{
		elementSelector: 'a',
		classNames: ['sf-button'],
		cssProperty: 'display',
		value: 'inline-block',
	},
	{
		elementSelector: 'a',
		classNames: ['sf-button'],
		cssProperty: 'border-radius',
		value: 'var(--sf-radius-2)',
	},
	{
		elementSelector: 'a',
		classNames: ['sf-button'],
		cssProperty: '--sf-padding',
		value: 'var(--sf-spacing-xs)',
	},
	{
		elementSelector: 'a',
		classNames: ['sf-button'],
		cssProperty: 'padding',
		value: 'var(--sf-padding)',
	},
	{
		elementSelector: 'a',
		classNames: ['sf-button'],
		cssProperty: 'font-family',
		value: 'inherit',
	},
	{ elementSelector: 'a', classNames: ['sf-button'], cssProperty: 'font-size', value: 'inherit' },
	{
		elementSelector: 'a',
		classNames: ['sf-button'],
		cssProperty: 'font-weight',
		value: 'inherit',
	},
	{
		elementSelector: 'a',
		classNames: ['sf-button'],
		cssProperty: 'border',
		value: '1px solid rgb(var(--sf-fg_primary) / var(--sf-alpha-3))',
	},
	{
		elementSelector: 'a',
		classNames: ['sf-button', 'sf-is-overlay'],
		cssProperty: 'border-radius',
		value: 'var(--sf-radius-3)',
	},

	// ─── Summary element ──────────────────────────────────────────────────────
	// The heading of a <details> is pressed like a button, so summary.sf gets the same
	// chrome as button.sf / a.sf-button. Its disclosure marker is left to the component.
	...(
		[
			['border-radius', 'var(--sf-radius-2)'],
			['--sf-padding', 'var(--sf-spacing-xs)'],
			['padding', 'var(--sf-padding)'],
			['border', '1px solid rgb(var(--sf-fg_primary) / var(--sf-alpha-3))'],
		] as const
	).map(([cssProperty, value]): RuleSpec => ({
		elementSelector: 'summary',
		classNames: ['sf'],
		cssProperty,
		value,
	})),

	// ─── Code element ─────────────────────────────────────────────────────────
	// Inline code / identifier content. Applied via <code class="sf">, matching
	// button.sf / a.sf opt-in pattern. Content-only: sets mono font. Size and
	// layout (nowrap, overflow) are consumer choices.
	{
		elementSelector: 'code',
		classNames: ['sf'],
		cssProperty: 'font-family',
		value: 'var(--sf-font-mono)',
	},

	// ─── Blockquote element ───────────────────────────────────────────────────
	// A quote: <blockquote class="sf">. The stripe down its leading edge is what's unique
	// to quotes; surface and padding come from whatever depth it wears. The stripe is a line on
	// the page, so it's the brand's ink: lilac was 1.78:1 on light's page.
	{
		elementSelector: 'blockquote',
		classNames: ['sf'],
		cssProperty: 'border-inline-start',
		value: 'calc(var(--sf-stroke-3) * 2) solid rgb(var(--sf-primary_ink))',
	},

	// ─── List elements ────────────────────────────────────────────────────────
	// A list: <ul class="sf"> / <ol class="sf">. The reset clears markers and indent; the
	// theme brings them back. The indent is in em so the markers keep their room at any
	// text size. Space between items is the document's (block spacing).
	...(
		[
			['ul', 'disc'],
			['ol', 'decimal'],
		] as const
	).flatMap(([el, marker]): RuleSpec[] => [
		{ elementSelector: el, classNames: ['sf'], cssProperty: 'list-style', value: marker },
		{
			elementSelector: el,
			classNames: ['sf'],
			cssProperty: 'padding-inline-start',
			value: '1.5em',
		},
	]),

	// ─── Pre element ──────────────────────────────────────────────────────────
	// A code block: <pre class="sf">. Theme gives it padding, corners and the mono font;
	// the code inside inherits the font (otherwise the browser's own monospace wins).
	// Colours come from the syntax-highlighting theme, not here.
	{
		elementSelector: 'pre',
		classNames: ['sf'],
		cssProperty: 'padding',
		value: 'var(--sf-spacing-sm) var(--sf-spacing-md)',
	},
	{
		elementSelector: 'pre',
		classNames: ['sf'],
		cssProperty: 'border-radius',
		value: 'var(--sf-radius-2)',
	},
	{
		elementSelector: 'pre',
		classNames: ['sf'],
		cssProperty: 'font-family',
		value: 'var(--sf-font-mono)',
	},
	{
		elementSelector: 'pre',
		classNames: ['sf'],
		pseudo: ' code',
		cssProperty: 'font-family',
		value: 'inherit',
	},

	// span.sf-loudness-3 — text carriers at loudness-3 gain heavier weight.
	// Scoped to span (not bare) so a loud card <div class="sf-loudness-3"> does not
	// cascade bold onto every descendant. Extend to other text carriers (button, a,
	// code, etc.) via similar compound selectors as they surface a need.
	{
		elementSelector: 'span',
		classNames: ['sf-loudness-3'],
		cssProperty: 'font-weight',
		value: '600',
	},

	// Loudness-2 on buttons and link-buttons: a light tint of the text colour, so the
	// control shows on any surface (page, card, sheet) without knowing which one.
	...(
		[
			['button', 'sf'],
			['a', 'sf-button'],
		] as const
	).flatMap(([el, base]): RuleSpec[] => [
		{
			elementSelector: el,
			classNames: [base, 'sf-loudness-2'],
			cssProperty: 'background',
			value: underFill('rgb(from currentColor r g b / var(--sf-alpha-1))'),
		},
	]),

	// Loudness-3 solid fill — button-only. Non-button elements (cards) get loudness-3 prominence
	// via sf-depth-1 × sf-loudness-3 shadow/border compound selectors; they keep their surface
	// background.
	...fill(
		{ elementSelector: 'button', classNames: ['sf', 'sf-loudness-3'] },
		'rgb(var(--sf-fg_primary))',
	),
	...words(
		{ elementSelector: 'button', classNames: ['sf', 'sf-loudness-3'] },
		'rgb(var(--sf-fg_inverted))',
	),
	// A loud button keeps a faint edge in its text's colour: its fill is the text colour, so an
	// edge in the text colour (a border, or the ordinary 30% edge) would vanish into it. The edge
	// goes with the fill, as its part, so floating or contained keeps it
	// (docs/design-system/themes/root-theme/parts.md, "Fill parts").
	...loudEdge(
		{ elementSelector: 'button', classNames: ['sf', 'sf-loudness-3'] },
		'var(--sf-alpha-4)',
	),

	// ─── Input element ────────────────────────────────────────────────────────
	// input.sf carries only input-specific chrome. Shared editable-form-control base style
	// (border, radius, padding-bridge, font, focus) lives on sf-field — text/select/textarea
	// wear `sf sf-field` together to opt in. accent-color stays on input.sf because it
	// applies to checkbox/radio/range which want the tint without full field chrome.
	{
		elementSelector: 'input',
		classNames: ['sf'],
		cssProperty: 'accent-color',
		value: 'rgb(var(--sf-primary_ink))',
	},
	// Checkboxes and radios are sized from the text around them, so they grow and shrink
	// with the type scale instead of each component fixing a pixel size.
	{
		elementSelector: 'input',
		classNames: ['sf'],
		pseudo: ':is([type="checkbox"], [type="radio"])',
		cssProperty: 'width',
		value: '1em',
	},
	{
		elementSelector: 'input',
		classNames: ['sf'],
		pseudo: ':is([type="checkbox"], [type="radio"])',
		cssProperty: 'height',
		value: '1em',
	},

	// ─── sf-switch / sf-thumb ─────────────────────────────────────────────────
	// The switch is a button.sf with its own shape: a pill a little over two knobs long,
	// with a thin gap round the knob. The role makes the rule stronger than a theme's plain
	// button.sf rule, so a theme with square buttons keeps round switches unless it
	// restyles sf-switch itself. Everything is in em so sf-text-* scales the whole switch.
	...(
		[
			['border-radius', 'var(--sf-radius-full)'],
			['--sf-padding', '0.2em'],
			['inline-size', '2.5em'],
		] as const
	).map(([cssProperty, value]): RuleSpec => ({
		elementSelector: 'button',
		classNames: ['sf-switch'],
		pseudo: ':is([role="switch"])',
		cssProperty,
		value,
	})),
	// A toast is a short message you glance at, so its text is heavier, whatever its colour.
	{ classNames: ['sf-toast'], cssProperty: 'font-weight', value: 'var(--sf-weight-3)' },
	// The knob: round, one text-em across, muted at rest and primary when on. Its icon
	// is a little smaller than the knob and always contrasts with its fill.
	{ classNames: ['sf-thumb'], cssProperty: 'border-radius', value: 'var(--sf-radius-full)' },
	{ classNames: ['sf-thumb'], cssProperty: 'font-size', value: '0.8em' },
	{ classNames: ['sf-thumb'], cssProperty: 'inline-size', value: '1.25em' },
	{ classNames: ['sf-thumb'], cssProperty: 'block-size', value: '1.25em' },
	...fill({ classNames: ['sf-thumb'] }, 'rgb(var(--sf-fg_primary) / var(--sf-alpha-5))'),
	...words({ classNames: ['sf-thumb'] }, 'rgb(var(--sf-fg_inverted))'),
	{
		classNames: ['sf-thumb', 'sf-on-current'],
		cssProperty: 'background',
		value: 'rgb(var(--sf-primary_ink))',
	},
	...words({ classNames: ['sf-thumb', 'sf-on-current'] }, 'rgb(var(--sf-fg_on_primary))'),

	// ─── Compact units: sf-chip, sf-tag, sf-status, sf-counter ────────────────
	// Each is its own element type. A chip stands for an input, attribute or action (an entered
	// item, a filter, a choice, a suggestion); tag, status and counter are the read-only labels for
	// a category, a state and a count. Any element may wear them (a span, a button, a link), so the
	// rules for the class alone are the base style. The root theme draws all four the same but for
	// a counter's padding (a theme may tell them apart); they carry only their corners and padding.
	// Colour and weight come from the shared loudness × variant rules. With no variant, loudness-3
	// still means the loudest unit, so they get the neutral solid fill the shared rules give only
	// buttons. Wearers add sf-single-line; display is structural (reset); wrapping is the layout's.
	...(['sf-chip', 'sf-tag', 'sf-status', 'sf-counter'] as const).flatMap((unit): RuleSpec[] => [
		{ classNames: [unit], cssProperty: 'border-radius', value: 'var(--sf-radius-3)' },
		...fill({ classNames: [unit, 'sf-loudness-3'] }, 'rgb(var(--sf-fg_primary))'),
		...words({ classNames: [unit, 'sf-loudness-3'] }, 'rgb(var(--sf-fg_inverted))'),
	]),
	...(['sf-chip', 'sf-tag', 'sf-status'] as const).map((unit): RuleSpec => ({
		classNames: [unit],
		cssProperty: 'padding',
		value: UNIT_PADDING,
	})),
	// Padding gives a fill room, so a counter has it only with one: loud, or tinted in a colour.
	// One with none is a number among words, and in a button it made the button taller than the
	// rest of its bar (34px to 42px).
	{ classNames: ['sf-counter', 'sf-loudness-3'], cssProperty: 'padding', value: UNIT_PADDING },
	...COLOURS.map(([variant]): RuleSpec => ({
		classNames: ['sf-counter', 'sf-loudness-2', `sf-variant-${variant}`],
		cssProperty: 'padding',
		value: UNIT_PADDING,
	})),
	// A loud chip keeps a faint edge in its text's colour, as a loud button does.
	...loudEdge({ classNames: ['sf-chip', 'sf-loudness-3'] }, 'var(--sf-alpha-3)'),
	// A chip you press or follow is still a chip: it keeps the chip's own corners and edge over the
	// button / link base style, which outranks rules for a marker alone. The compound selectors tie
	// with button.sf / a.sf-button; sf-chip's cascade order settles it (a marker refines its element).
	...(['button', 'a'] as const).flatMap((el): RuleSpec[] => [
		{
			elementSelector: el,
			classNames: ['sf-chip'],
			cssProperty: 'border-radius',
			value: 'var(--sf-radius-3)',
		},
		{
			elementSelector: el,
			classNames: ['sf-chip'],
			cssProperty: 'border',
			value: 'var(--sf-stroke-1) solid rgb(var(--sf-fg_primary) / var(--sf-alpha-3))',
		},
	]),

	// ─── sf-menu-item ─────────────────────────────────────────────────────────
	// A row in a menu. On a button, link or group heading the element's rules are the base style
	// and outrank these, so rows look like contained buttons (a group heading, which has no pointer
	// of its own, takes this one). On a label holding a control or an option in a list of
	// suggestions, which have no base style, these rules for the class alone are the base style: a
	// button's, so the row lines up with the others and follows the size classes as they do.
	...(
		[
			['border-radius', 'var(--sf-radius-2)'],
			['--sf-padding', 'var(--sf-spacing-xs)'],
			['padding', 'var(--sf-padding)'],
			['border', '1px solid rgb(var(--sf-fg_primary) / var(--sf-alpha-3))'],
			['cursor', 'pointer'],
		] as const
	).map(([cssProperty, value]): RuleSpec => ({
		classNames: ['sf-menu-item'],
		cssProperty,
		value,
	})),

	// ─── sf-badge, and a counter over another element ──────────────────────────
	// A badge, with nothing in it (sf-badge), or a count over a box (sf-counter sf-is-overlay): the
	// badge a dot, the count a small round number. Where it sits is the author's (sl-over and the
	// align words); a floating one's overhang past its corner is here, as a margin: held to two
	// sides, it moves out only on those, at any corner and in right-to-left text. Its overhang goes
	// with the badge's size, so it's the theme's; where it sits isn't. A count overhangs sideways
	// only, by 0.5rem (half a count of one figure; a wider one grows back over what it marks), and
	// keeps the box's top, as one in a bar at the top of the screen has only the bar's room above
	// it (owner, 2026-11-26). The badge is the text colour, a fill, so floating keeps it; one
	// wearing a variant takes the variant's fill (loudness × variant, a later layer), as on any
	// box.
	{ classNames: ['sf-badge'], cssProperty: 'border-radius', value: 'var(--sf-radius-full)' },
	{
		classNames: ['sf-counter', 'sf-is-overlay'],
		cssProperty: 'border-radius',
		value: 'var(--sf-radius-full)',
	},
	{ classNames: ['sf-badge', 'sf-is-overlay'], cssProperty: 'margin', value: '-0.125rem' },
	{ classNames: ['sf-counter', 'sf-is-overlay'], cssProperty: 'margin', value: '0 -0.5rem' },
	...fill({ classNames: ['sf-badge'] }, 'currentColor'),
	{ classNames: ['sf-badge'], cssProperty: 'inline-size', value: '0.5rem' },
	{ classNames: ['sf-badge'], cssProperty: 'block-size', value: '0.5rem' },
	{
		classNames: ['sf-counter', 'sf-is-overlay'],
		cssProperty: 'font-size',
		value: 'var(--sf-text-xs)',
	},
	{
		classNames: ['sf-counter', 'sf-is-overlay'],
		cssProperty: 'padding',
		value: '0.125rem var(--sf-spacing-2xs)',
	},
	// As wide as it is tall at least, so one digit is a circle.
	{
		classNames: ['sf-counter', 'sf-is-overlay'],
		cssProperty: 'min-inline-size',
		value: 'calc(1em + 0.25rem)',
	},
	{ classNames: ['sf-counter', 'sf-is-overlay'], cssProperty: 'text-align', value: 'center' },

	// ─── sf-swatch ────────────────────────────────────────────────────────────
	// Colour-surface tile — chrome only. Consumers set width/height (component metric).
	// Padding: 0 is root theme's default; a padded-frame theme overrides + adds background-clip.
	{ classNames: ['sf-swatch'], cssProperty: 'padding', value: '0' },
	{
		classNames: ['sf-swatch'],
		cssProperty: 'border',
		value: 'var(--sf-stroke-1) solid rgb(var(--sf-border_color) / var(--sf-alpha-2))',
	},
	{ classNames: ['sf-swatch'], cssProperty: 'border-radius', value: 'var(--sf-radius-1)' },
	// Its line and focus stand apart, so they don't meet its colour (Line parts).
	{ classNames: ['sf-swatch'], cssProperty: '--sfx-line-gap', value: 'var(--sf-stroke-2)' },
	// The gap is its own, so it keeps room for it, all round as it can't tell a row from a column:
	// set the smallest spacing apart, a line or focus stays off the next swatch. Only one that can be
	// pressed, so can be selected or tabbed to (a colour shown inside a button doesn't grow it).
	{
		classNames: ['sf-swatch'],
		pseudo: ':enabled',
		cssProperty: 'margin',
		value: 'var(--sf-stroke-2)',
	},

	// Tabbed to, the outline keeps the gap, so it doesn't touch the colour.
	{
		classNames: ['sf-swatch'],
		pseudo: ':focus-visible',
		cssProperty: 'outline-offset',
		value: 'var(--sfx-line-gap)',
	},

	// Swatch hover — a line, as the swatch's own colour hides a tint. In the text colour, as a
	// swatch's marks are, so it doesn't clash with the colours; faint, a hint, so it isn't read as
	// selected or focus.
	{
		classNames: ['sf-swatch', 'sf-on-hover'],
		cssProperty: '--sfx-line-color',
		value: 'var(--sf-fg_primary)',
	},
	{ classNames: ['sf-swatch', 'sf-on-hover'], cssProperty: '--sfx-line-alpha', value: '0.25' },
	...drawsLine(['sf-swatch', 'sf-on-hover']),
	// A selected swatch is a dot in the middle, not a line, so it still shows while tabbed to, the
	// outline being focus's (as React Aria's and ServiceNow's swatch pickers). The surface colour
	// edged in the text colour shows on any colour. The edge is a border, not a shadow: high
	// contrast drops shadows. It keeps the swatch's own faint edge, not selected's brand edge.
	{ classNames: ['sf-swatch', 'sf-on-selected'], cssProperty: 'position', value: 'relative' },
	{
		classNames: ['sf-swatch', 'sf-on-selected'],
		cssProperty: 'border-color',
		value: 'rgb(var(--sf-border_color) / var(--sf-alpha-2))',
	},
	...(
		[
			['content', '""'],
			['position', 'absolute'],
			['inset', '0'],
			['margin', 'auto'],
			['inline-size', '11px'],
			['block-size', '11px'],
			['border-radius', '50%'],
			['background', 'rgb(var(--sfx-surface-color, var(--sf-surface_page)))'],
			['border', '1.5px solid rgb(var(--sf-fg_primary))'],
		] as const
	).map(([cssProperty, value]): RuleSpec => ({
		classNames: ['sf-swatch', 'sf-on-selected'],
		pseudo: '::after',
		cssProperty,
		value,
	})),

	// ─── sf-avatar ────────────────────────────────────────────────────────────
	// User / entity identity indicator. Solid-fill compact element for initials,
	// photo, or icon. Theme decides corners (root theme: fully round via radius-full),
	// default colours (fg_primary bg + fg_inverted text), and layout (inline-flex
	// centred). Variant compound selectors swap the background for semantic colour roles.
	// Consumer sets the size, since avatar sizes vary widely per use case (small
	// comment avatar vs large profile avatar).
	{ classNames: ['sf-avatar'], cssProperty: 'display', value: 'inline-flex' },
	{ classNames: ['sf-avatar'], cssProperty: 'align-items', value: 'center' },
	{ classNames: ['sf-avatar'], cssProperty: 'justify-content', value: 'center' },
	{ classNames: ['sf-avatar'], cssProperty: 'border-radius', value: 'var(--sf-radius-full)' },
	...fill({ classNames: ['sf-avatar'] }, 'rgb(var(--sf-fg_primary))'),
	...words({ classNames: ['sf-avatar'] }, 'rgb(var(--sf-fg_inverted))'),
	// Variant compound selectors — semantic colour role overrides the neutral default fill.
	// Bare sf-avatar still works if a theme doesn't define these (graceful degradation).
	...(
		[
			['featured', 'primary'],
			['primary', 'primary'],
			['danger', 'danger'],
			['warning', 'warning'],
			['success', 'success'],
			['info', 'info'],
		] as const
	).flatMap(([variant, role]): RuleSpec[] => {
		const avatar: RuleSelector = { classNames: ['sf-avatar', `sf-variant-${variant}`] }
		return [
			...fill(avatar, `rgb(var(--sf-${role}))`),
			...words(avatar, `rgb(var(--sf-fg_on_${role}))`),
		]
	}),

	// ─── sf-scrim ─────────────────────────────────────────────────────────────
	// Modal backdrop. Black tint darkens regardless of theme; alpha and blur via tokens.
	{
		classNames: ['sf-scrim'],
		cssProperty: 'background',
		value: 'rgb(0 0 0 / var(--sf-alpha-5))',
	},
	{ classNames: ['sf-scrim'], cssProperty: 'backdrop-filter', value: 'blur(var(--sf-blur-md))' },

	// ─── sf-content-frame ─────────────────────────────────────────────────────
	// Frame around focusable content (CodeMirror, TipTap, contenteditable, iframe).
	// The frame itself isn't focusable; :focus-within surfaces descendant focus as a
	// border in the brand ink. Consumer keeps layout / overflow / transition scoped.
	// At rest the edge is the text colour at 60%, as a field's: the frame is where you type,
	// so it must be found (3:1); the border grey is for boxes you don't act on.
	{
		classNames: ['sf-content-frame'],
		cssProperty: 'border',
		value: 'var(--sf-stroke-1) solid rgb(var(--sf-fg_primary) / var(--sf-alpha-6))',
	},
	{
		classNames: ['sf-content-frame'],
		cssProperty: 'border-radius',
		value: 'var(--sf-radius-1)',
	},
	{
		classNames: ['sf-content-frame'],
		pseudo: ':focus-within',
		cssProperty: 'border-color',
		value: 'rgb(var(--sf-primary_ink))',
	},

	// ─── sf-field ─────────────────────────────────────────────────────────────
	// Shared editable-form-control chrome. Consumers on <input>, <select>, <textarea>
	// wear this alongside sf-size-* for padding scale. Element-specific extras
	// (select chevron etc.) live in compound rules below in the same layer.
	{ classNames: ['sf-field'], cssProperty: 'border-radius', value: 'var(--sf-radius-2)' },
	// Control-scale default, same as button.sf; sf-size-* overrides.
	{ classNames: ['sf-field'], cssProperty: '--sf-padding', value: 'var(--sf-spacing-xs)' },
	{ classNames: ['sf-field'], cssProperty: 'padding', value: 'var(--sf-padding)' },
	// Fields are writable surfaces: white in light, and in dark the page's colour (DARK_RULES); the
	// edge shows where one is on a surface its own colour. Focus shows as on anything else.
	{
		classNames: ['sf-field'],
		cssProperty: 'background',
		value: underFill('rgb(var(--sf-surface-0))'),
	},
	{ classNames: ['sf-field'], cssProperty: 'color', value: 'rgb(var(--sf-fg_primary))' },
	// Inherit typography from the parent (match surrounding text) without inheriting
	// the reading line-height — the `font` shorthand would pull line-height too,
	// which stretches single-line controls in body-text contexts (body: 1.6).
	// Native <input>'s browser default line-height (`normal`, ~1.2) is right here.
	{ classNames: ['sf-field'], cssProperty: 'font-family', value: 'inherit' },
	{ classNames: ['sf-field'], cssProperty: 'font-size', value: 'inherit' },
	{ classNames: ['sf-field'], cssProperty: 'font-weight', value: 'inherit' },
	// The text colour at 60%: a field has no text of its own to mark it out, so its edge
	// is what shows it's there (3:1). Buttons' 30% edge is looks; their text shows them.
	{
		classNames: ['sf-field'],
		cssProperty: 'border',
		value: 'var(--sf-stroke-1) solid rgb(var(--sf-fg_primary) / var(--sf-alpha-6))',
	},
	// Placeholder — muted, at quiet text's alpha so it reads on every surface, and italic, so it
	// reads as nothing entered yet beside quiet text at the same alpha.
	{
		classNames: ['sf-field'],
		pseudo: '::placeholder',
		cssProperty: 'color',
		value: 'rgb(var(--sf-fg_primary) / var(--sf-alpha-7))',
	},
	{
		classNames: ['sf-field'],
		pseudo: '::placeholder',
		cssProperty: 'font-style',
		value: 'italic',
	},

	// select.sf-field — chevron indicator + right-padding to clear it. Element-scoped
	// so only selects get these; in sf-element with .sf-field, more specific than its padding rules
	// (wordPadding's too) so padding-right wins. With no --sf-padding set, the arrow keeps its room.
	// currentColor via two crossed linear-gradients — URL-referenced SVGs don't inherit
	// currentColor cross-browser, and a hard-coded hex would fight themes. `appearance: none`
	// is in the reset layer (structural browser-strip, not theme concern).
	{
		elementSelector: 'select',
		classNames: ['sf-field'],
		cssProperty: 'background-image',
		value: 'linear-gradient(135deg, transparent 50%, currentColor 50%), linear-gradient(45deg, currentColor 50%, transparent 50%)',
	},
	{
		elementSelector: 'select',
		classNames: ['sf-field'],
		cssProperty: 'background-position',
		value: 'calc(100% - 13px) 50%, calc(100% - 8px) 50%',
	},
	{
		elementSelector: 'select',
		classNames: ['sf-field'],
		cssProperty: 'background-size',
		value: '5px 5px',
	},
	{
		elementSelector: 'select',
		classNames: ['sf-field'],
		cssProperty: 'background-repeat',
		value: 'no-repeat',
	},
	{
		elementSelector: 'select',
		classNames: ['sf-field'],
		cssProperty: 'padding-right',
		value: 'calc(var(--sf-padding, 0px) + var(--sf-spacing-md))',
	},

	// ─── Horizontal rule ──────────────────────────────────────────────────────
	// A divider: <hr class="sf">. Replaces the browser's inset border with a single line.
	// Space around it is the container's (a layout's gap, or block spacing), not the theme's.
	{ elementSelector: 'hr', classNames: ['sf'], cssProperty: 'height', value: '0' },
	{ elementSelector: 'hr', classNames: ['sf'], cssProperty: 'border', value: '0' },
	{
		elementSelector: 'hr',
		classNames: ['sf'],
		cssProperty: 'border-top',
		value: `var(--sf-stroke-1) solid ${BORDER}`,
	},

	// ─── Table elements ───────────────────────────────────────────────────────
	// Theme-wide defaults for data tables. border-collapse:separate + border-spacing:0 is
	// required so that box-shadow works on sticky <td> cells (collapse merges cell paint layers
	// which clips overflow; separate gives each cell its own box).
	// depth controls surface colour and corners; pinned columns (sl-pin-*) get their overflow
	// treatment from the sf-is-overflow-* rules; border-bottom on tr:last-child td removes the
	// orphan bottom edge.
	{ elementSelector: 'table', cssProperty: 'border-collapse', value: 'separate' },
	{ elementSelector: 'table', cssProperty: 'border-spacing', value: '0' },
	// table.sf — data tables are dense; smaller text is the common default.
	{
		elementSelector: 'table',
		classNames: ['sf'],
		cssProperty: 'font-size',
		value: 'var(--sf-text-sm)',
	},
	{
		elementSelector: 'td',
		cssProperty: 'border-bottom',
		value: `1px solid ${BORDER}`,
	},
	{ elementSelector: 'td', cssProperty: 'vertical-align', value: 'middle' },
	{
		elementSelector: 'td',
		cssProperty: 'padding',
		value: 'var(--sf-spacing-xs) var(--sf-spacing-sm)',
	},
	{
		elementSelector: 'tr',
		pseudo: ':last-child td',
		cssProperty: 'border-bottom',
		value: 'none',
	},
	{
		elementSelector: 'th',
		cssProperty: 'border-bottom',
		value: `1px solid ${BORDER}`,
	},
	{ elementSelector: 'th', cssProperty: 'text-align', value: 'left' },
	{ elementSelector: 'th', cssProperty: 'vertical-align', value: 'middle' },
	{ elementSelector: 'th', cssProperty: 'font-weight', value: '600' },
	{
		elementSelector: 'th',
		cssProperty: 'padding',
		value: 'var(--sf-spacing-xs) var(--sf-spacing-sm)',
	},

	// depth-1 × th — compact admin/data-table header treatment.
	// Specificity 0-1-1 beats bare th (0-0-1); content tables outside a depth surface are unaffected.
	{
		classNames: ['sf-depth-1'],
		pseudo: ' th',
		cssProperty: 'font-size',
		value: 'var(--sf-text-xs)',
	},
	{
		classNames: ['sf-depth-1'],
		pseudo: ' th',
		cssProperty: 'text-transform',
		value: 'uppercase',
	},
	{
		classNames: ['sf-depth-1'],
		pseudo: ' th',
		cssProperty: 'letter-spacing',
		value: 'var(--sf-tracking-wide)',
	},
	{
		classNames: ['sf-depth-1'],
		pseudo: ' th',
		cssProperty: 'color',
		value: 'rgb(var(--sf-fg_primary) / var(--sf-alpha-7))',
	},
]

// Dark shows height by lighter surfaces, a step a depth up from the page, where light makes all
// that's raised white; and its fields are the page's colour
// (docs/design-system/themes/root-theme/README.md, "Surfaces"). A modal takes a menu's surface, not
// a step lighter: the scrim sets it apart, and its shadow and edge do, as in light, so the danger
// ink and red text keep their contrast on it (owner, 2026-11-29). Its quiet text takes light's 70%:
// 5.88:1 on its lightest surface, a menu or a modal. Its tints are made from the page (tintRules).
const DARK_RULES: RuleSpec[] = [
	...tintRules('--sf-surface_page'),
	// Red's text takes less red: half red was 4.07:1 on a menu. The other colours' text reaches
	// 4.5:1 there at half (info, the lowest, 4.58:1).
	{
		classNames: ['sf-variant-danger'],
		cssProperty: '--sfx-text-color',
		value: colourWords('danger', 40),
	},
	...(
		[
			['1', 2],
			['2', 3],
			['3', 3],
		] as const
	).flatMap(([depth, step]): RuleSpec[] => {
		const shade = `var(--sf-surface-${step})`
		return [
			{ classNames: [`sf-depth-${depth}`], cssProperty: '--sfx-surface-color', value: shade },
			{
				classNames: [`sf-depth-${depth}`],
				cssProperty: 'background',
				value: underFill(`rgb(${shade})`),
			},
		]
	}),
	{
		classNames: ['sf-field'],
		cssProperty: 'background',
		value: underFill('rgb(var(--sf-surface_page))'),
	},
]

// ─── Collapse thresholds ─────────────────────────────────────────────────
// System config — not theme data (collapseThresholdDefaults.ts). Seeded idempotently (upsert); not
// wiped by wipeDesignSystem so user edits survive a theme reseed.

function applyRule(db: Db, themeId: string, r: RuleSpec) {
	return createClassRuleTrusted(db, { themeId, ...r })
}

// ─── Orchestrator ────────────────────────────────────────────────────────

async function wipeDesignSystem(db: Db): Promise<void> {
	// The enabled list first: it keeps an enabled theme from being deleted.
	await db.delete(enabledThemes)
	// Themes cascade: theme_tokens, class_rules → class_rule_classes, and the new tables' rows
	// (parts, theme_rules, theme_settings and what hangs off them).
	await db.delete(themes)
	// The lists the themes' rows named, and the vocabulary, now nothing points at them.
	await wipeDesignLists(db)
	await db.delete(classVocabulary)
}

export async function seed(db: Db) {
	await wipeDesignSystem(db)

	// The lists first: a theme's rows point at them.
	for (const v of VOCABULARY) {
		await addVocabularyEntry(db, v)
	}
	await seedDesignLists(db)

	// The platform's themes from their files, a parent before its child, into T-185's tables.
	// Today's data below goes in under the same two themes until the stylesheet reads the files'.
	for (const file of [rootFile, darkFile]) await loadThemeFile(db, themeFile.parse(file))
	await createTheme(db, {
		id: PINK_ID,
		name: 'Pink',
		activationClass: 'theme-pink',
	})
	await setEnabledThemes(db, [ROOT_ID, DARK_ID, PINK_ID])

	let tokensSet = 0
	for (const [name, value] of Object.entries(ROOT_TOKENS)) {
		await setToken(db, { themeId: ROOT_ID, name, value })
		tokensSet++
	}
	for (const [name, value] of Object.entries(DARK_TOKEN_OVERRIDES)) {
		await setToken(db, { themeId: DARK_ID, name, value })
		tokensSet++
	}
	for (const [name, value] of Object.entries(PINK_TOKEN_OVERRIDES)) {
		await setToken(db, { themeId: PINK_ID, name, value })
		tokensSet++
	}

	let rulesCreated = 0
	for (const r of ROOT_RULES) {
		await applyRule(db, ROOT_ID, r)
		rulesCreated++
	}
	for (const r of DARK_RULES) {
		await applyRule(db, DARK_ID, r)
		rulesCreated++
	}

	for (const t of COLLAPSE_THRESHOLDS) {
		await setCollapseThreshold(db, t.name, t.value)
	}

	return {
		themesCreated: 3,
		tokensSet,
		vocabularyEntries: VOCABULARY.length,
		rulesCreated,
		collapseStepsSeeded: COLLAPSE_THRESHOLDS.length,
	}
}
