// The text styles (docs/design-system/essentials/page-format.md, "Text styles"), each one of the
// theme's fixed ranges (text.md, "Text"; colour.md, "Colour") written as a class. By step name,
// not prefix: sf-text-block is a wrapper, not a size.

import { MADE_CLASSES, TOKEN_RANGES } from './tokens.ts'

const { font, text, leading, tracking, alpha } = TOKEN_RANGES
export const FONTS = font.steps
export const SIZES = text.steps
export const LEADINGS = leading.steps
export const TRACKINGS = tracking.steps
export const ALPHAS = alpha.steps
// Each colour a colour class names (`primary-5`, `fg_primary`): the spec's colour tokens, as a theme
// has none of its own.
export const COLOURS = MADE_CLASSES.flatMap(({ name }) =>
	name.startsWith('sf-color-') && !name.startsWith('sf-color-alpha-')
		? [name.slice('sf-color-'.length)]
		: [],
)

export type Size = (typeof SIZES)[number]
export type Leading = (typeof LEADINGS)[number]

// Each setting a text style sets, in the order page-format.md lists them.
export const LOOK_SETTINGS = [
	'color',
	'alpha',
	'fontFamily',
	'fontSize',
	'lineHeight',
	'letterSpacing',
] as const

export type LookSetting = (typeof LOOK_SETTINGS)[number]

export interface Look {
	// What its class starts with.
	prefix: string
	// Its step names, or a colour's names.
	slots: readonly string[]
	// The CSS property its value in an inline style sets; a step sets none.
	property: string | null
}

export const LOOKS = {
	color: { prefix: 'sf-color-', slots: COLOURS, property: 'color' },
	alpha: { prefix: 'sf-color-alpha-', slots: ALPHAS, property: null },
	fontFamily: { prefix: 'sf-font-', slots: FONTS, property: 'font-family' },
	fontSize: { prefix: 'sf-text-', slots: SIZES, property: 'font-size' },
	lineHeight: { prefix: 'sf-leading-', slots: LEADINGS, property: 'line-height' },
	letterSpacing: { prefix: 'sf-tracking-', slots: TRACKINGS, property: 'letter-spacing' },
} as const satisfies Record<LookSetting, Look>
