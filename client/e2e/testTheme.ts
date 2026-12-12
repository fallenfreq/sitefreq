import type { TokenName } from '@sitefreq/design-system/tokens'

// A theme that looks deliberately unlike the root theme: twice the spacing, a wide page margin,
// a narrower page, another font and taller lines, divide lines drawn as a shadow instead of a
// border, and fill colours of its own. globalSetup.ts adds it to the tests' throwaway database
// only; it is never seeded.
// Every layout check runs under it as well as the root theme, because a theme changes the
// numbers layouts read, never how they behave (docs/design-system/essentials/layout.md, "Theme
// contract").

export const TEST_THEME_CLASS = 'theme-test'

export const TEST_THEME_TOKENS = {
	'--sf-spacing-2xs': '0.5rem',
	'--sf-spacing-xs': '1rem',
	'--sf-spacing-sm': '1.5rem',
	'--sf-spacing-md': '2rem',
	'--sf-spacing-lg': '3rem',
	'--sf-spacing-xl': '5rem',
	'--sf-spacing_page': '4rem',
	'--sf-width_page': '50rem',
	'--sf-font-1': 'Georgia, serif',
	'--sf-leading-relaxed': '2',
} satisfies Partial<Record<TokenName, string>>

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
