import type { TokenName } from '@sitefreq/design-system/tokens'

// A theme that looks deliberately unlike the root theme: twice the spacing, a wide page margin,
// a narrower page, another font and taller lines, thicker dashed lines between children, and fill
// colours of its own. The font is one the page loads, so text is as wide on every computer.
// globalSetup.ts adds it to the tests' throwaway database only; it is never seeded.
// Every layout check runs under it as well as the root theme, because a theme changes the
// numbers layouts read, never how they behave (docs/design-system/essentials/layout.md, "Theme
// contract").

export const TEST_THEME_CLASS = 'theme-test'

const rem = (value: number) => ({ value: { value, unit: 'rem' } })

// Its tokens, as a theme file holds them; the file's own schema checks them as it's loaded.
export const TEST_THEME_TOKENS = {
	'--sf-spacing-2xs': rem(0.5),
	'--sf-spacing-xs': rem(1),
	'--sf-spacing-sm': rem(1.5),
	'--sf-spacing-md': rem(2),
	'--sf-spacing-lg': rem(3),
	'--sf-spacing-xl': rem(5),
	'--sf-spacing_page': rem(4),
	'--sf-width_page': rem(50),
	'--sf-font-1': { value: [{ text: 'Lora' }, ',', 'serif'] },
	'--sf-leading-relaxed': { value: 2 },
} satisfies Partial<Record<TokenName, { value: unknown }>>

const srgb = (red: number, green: number, blue: number) => ({
	colorSpace: 'srgb',
	components: [red / 255, green / 255, blue / 255],
	alpha: 1,
})

// Its rules, as a theme file holds them, built on the root theme (globalSetup.ts gives it the root
// theme as its parent).
export const TEST_THEME_RULES = [
	// The line between children, thicker and dashed.
	{
		classes: ['sf-divide-y'],
		specParts: {
			'--sf-divider': {
				value: [{ value: 3, unit: 'px' }, 'dashed', { token: '--sf-border_color' }],
			},
		},
	},
	// Fills of its own, set as the root theme's fill part on the root theme's shapes: a context
	// keeps a theme's fill as it keeps the root's.
	{ classes: ['sf-avatar'], parentParts: { 'fill-color': { value: srgb(128, 0, 128) } } },
	{
		classes: ['sf-loudness-3', 'sf-variant-primary'],
		parentParts: { 'fill-color': { value: srgb(200, 100, 0) } },
	},
]
