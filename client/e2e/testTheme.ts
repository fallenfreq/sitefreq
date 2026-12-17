import type { TokenName } from '@sitefreq/design-system/tokens'

// A theme that looks deliberately unlike the root theme: twice the spacing, a wide page margin,
// a narrower page, another font and taller lines, divide lines drawn as a shadow instead of a
// border, and fill colours of its own. globalSetup.ts adds it to the tests' throwaway database
// only; it is never seeded.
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
	'--sf-font-1': { value: [{ text: 'Georgia' }, ',', 'serif'] },
	'--sf-leading-relaxed': { value: 2 },
} satisfies Partial<Record<TokenName, { value: unknown }>>

export const TEST_THEME_RULES = [
	{ classNames: ['sf-divide-y'], pseudo: ' > * + *', cssProperty: 'border-top', value: 'none' },
	{
		classNames: ['sf-divide-y'],
		pseudo: ' > * + *',
		cssProperty: 'box-shadow',
		value: '0 -3px 0 rgb(var(--sf-border_color))',
	},
	// Fills of its own, set as the fill part on the root theme's selectors
	// (docs/design-system/themes/root-theme/parts.md, "Fill parts"): a context keeps a theme's fill as
	// it keeps the root's.
	{ classNames: ['sf-avatar'], cssProperty: '--sfx-fill-color', value: 'rgb(128 0 128)' },
	{
		classNames: ['sf-loudness-3', 'sf-variant-primary'],
		cssProperty: '--sfx-fill-color',
		value: 'rgb(200 100 0)',
	},
] as const
