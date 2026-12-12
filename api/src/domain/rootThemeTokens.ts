// Our root theme's token values, and those our dark theme changes: the seed writes them, and
// `pnpm docs:lists` shows them on docs/design-system/themes/root-theme/README.md, "Values". Only
// type imports, so the docs' tools load this file as it is.
import type { TokenName } from '@sitefreq/design-system/tokens'

// Each token's value, by its name in the spec (design-system/tokens.ts): the root theme gives every one,
// another theme those it changes.
export type TokenValues = Partial<Record<TokenName, string>>

export const ROOT_TOKENS = {
	// Text sizes
	'--sf-text-xs': '0.75rem',
	'--sf-text-sm': '0.875rem',
	'--sf-text-base': '1rem',
	'--sf-text-lg': '1.125rem',
	'--sf-text-xl': '1.25rem',
	'--sf-text-2xl': '1.5rem',
	'--sf-text-3xl': '1.875rem',
	'--sf-text-4xl': '2.25rem',
	'--sf-text-5xl': '3rem',
	'--sf-text-6xl': '3.75rem',
	'--sf-text-7xl': '4.5rem',
	'--sf-text-8xl': '6rem',
	'--sf-text-9xl': '8rem',

	// Spacing
	'--sf-spacing-none': '0px',
	'--sf-spacing-2xs': '0.25rem',
	'--sf-spacing-xs': '0.5rem',
	'--sf-spacing-sm': '0.75rem',
	'--sf-spacing-md': '1rem',
	'--sf-spacing-lg': '1.5rem',
	'--sf-spacing-xl': '2.5rem',
	// Page margin and width: their rules are docs/design-system/essentials/side-margins.md's.
	'--sf-spacing_page': 'var(--sf-spacing-lg)',
	'--sf-width_page': '80rem',
	// Material's symbols sit small in their square, so they're drawn larger than their text.
	'--sf-icon_scale': '1.5',

	// Leading
	'--sf-leading-none': '1',
	'--sf-leading-tight': '1.25',
	'--sf-leading-snug': '1.375',
	'--sf-leading-normal': '1.5',
	'--sf-leading-relaxed': '1.625',
	'--sf-leading-loose': '2',

	// Tracking
	'--sf-tracking-tight': '-0.025em',
	'--sf-tracking-normal': '0em',
	'--sf-tracking-wide': '0.025em',

	// Shadow shapes
	'--sf-shadow-sm': '0 1px 4px',
	'--sf-shadow-md': '0 2px 8px',
	'--sf-shadow-lg': '0 4px 16px',
	'--sf-shadow-xl': '0 8px 24px',

	'--sf-shadow-opacity': '0.12',

	// Blur: md is the scrim's; sm is unused by the root theme.
	'--sf-blur-sm': '6px',
	'--sf-blur-md': '8px',

	// Primary palette: soft lilac. The brand's fill is step 4; its ink is a colour of its own (below).
	'--sf-primary-1': '242 234 255',
	'--sf-primary-2': '230 215 255',
	'--sf-primary-3': '217 191 255',
	'--sf-primary-4': '200 165 255',
	'--sf-primary-5': '178 143 232',
	'--sf-primary-6': '156 122 208',
	'--sf-primary-7': '130 97 177',
	'--sf-primary-8': '105 77 145',
	'--sf-primary-9': '84 60 117',

	// Surface palette. In light the page is 2 (--sf-surface_page) and what's raised off it is 0,
	// white, lifted by its shadow; 3 and up are for lines and fills, as text on them would fall
	// short (docs/design-system/themes/root-theme/README.md, "Surfaces").
	'--sf-surface-0': '255 255 255',
	'--sf-surface-1': '250 250 250',
	'--sf-surface-2': '244 244 245',
	'--sf-surface-3': '228 228 231',
	'--sf-surface-4': '212 212 216',
	'--sf-surface-5': '113 113 122',
	'--sf-surface-6': '82 82 91',
	'--sf-surface-7': '63 63 70',
	'--sf-surface-8': '39 39 42',
	'--sf-surface-9': '24 24 27',

	// Alpha steps
	'--sf-alpha-1': '0.1',
	'--sf-alpha-2': '0.2',
	'--sf-alpha-3': '0.3',
	'--sf-alpha-4': '0.4',
	'--sf-alpha-5': '0.5',
	'--sf-alpha-6': '0.6',
	'--sf-alpha-7': '0.7',
	'--sf-alpha-8': '0.8',
	'--sf-alpha-9': '0.9',

	// Opacity: the steps bunch up at both ends, where the useful ones are (a ghost, nearly
	// solid), rather than going up evenly.
	'--sf-opacity-1': '0.05',
	'--sf-opacity-2': '0.15',
	'--sf-opacity-3': '0.3',
	'--sf-opacity-4': '0.5',
	'--sf-opacity-5': '0.7',
	'--sf-opacity-6': '0.85',
	'--sf-opacity-7': '0.95',

	// Font weight
	'--sf-weight-1': '400',
	'--sf-weight-2': '500',
	'--sf-weight-3': '600',
	'--sf-weight-4': '700',

	// Radius
	'--sf-radius-0': '0px',
	'--sf-radius-full': '9999px',
	'--sf-radius-1': '4px',
	'--sf-radius-2': '8px',
	'--sf-radius-3': '16px',

	// Stroke: 1 for borders, 2 for focus and selection, 3 for emphasis.
	'--sf-stroke-1': '1px',
	'--sf-stroke-2': '2px',
	'--sf-stroke-3': '4px',

	// Font families. 3 is the page's text until a theme gives it a typeface of its own.
	'--sf-font-1': '"Source Sans Pro", Inter, system-ui, sans-serif',
	'--sf-font-2': '"Lora", Georgia, serif',
	'--sf-font-3': 'var(--sf-font-1)',
	'--sf-font-mono': '"Source Code Pro", "Fira Code", monospace',

	// Semantic tokens
	'--sf-fg_primary': '38 40 36',
	'--sf-fg_inverted': '255 255 255',
	'--sf-primary': 'var(--sf-primary-4)',
	'--sf-surface_page': 'var(--sf-surface-2)',
	// The text colour, faint, reads alike on every surface.
	'--sf-border_color': 'var(--sf-fg_primary)',
	// 16% in light: on the grey page, a fainter line read as washed out.
	'--sf-border_alpha': '0.16',
	'--sf-shadow': '0 0 0',
	// Colour roles' fills and inks (docs/design-system/essentials/colour.md, "Fill and ink"). Brand,
	// danger and info inks: as colourful as standard colour allows at 4.5:1 on the page; amber and
	// green darker would turn brown and dull. The brand's ink isn't a step of its scale (those are
	// washed out), so a theme that sets the scale sets the ink too.
	'--sf-primary_ink': '155 47 255',
	'--sf-danger': '200 16 58',
	'--sf-danger_ink': '224 0 63',
	'--sf-warning': '245 158 11',
	'--sf-warning_ink': '214 110 0',
	'--sf-success': '34 197 94',
	'--sf-success_ink': '8 160 72',
	'--sf-info': '37 99 235',
	'--sf-info_ink': '28 98 255',
	'--sf-fg_on_primary': '38 40 36',
	'--sf-fg_on_danger': '255 255 255',
	'--sf-fg_on_warning': '38 40 36',
	'--sf-fg_on_success': '38 40 36',
	'--sf-fg_on_info': '255 255 255',
} satisfies Record<TokenName, string>

export const DARK_TOKEN_OVERRIDES = {
	'--sf-fg_primary': '241 241 241',
	'--sf-fg_inverted': '11 18 26',
	// Shadows barely show on dark at the root's shadow opacity.
	'--sf-shadow-opacity': '0.4',
	// Dark keeps 12%, which reads well there.
	'--sf-border_alpha': '0.12',
	// The fills reach 3:1 on the dark page, so most inks are their fills here.
	'--sf-primary_ink': 'var(--sf-primary)',
	'--sf-danger_ink': '239 68 68',
	'--sf-warning_ink': 'var(--sf-warning)',
	'--sf-success_ink': 'var(--sf-success)',
	'--sf-info_ink': '59 130 246',
	// Surface palette: 0 is near-black; the page is 1, as a black page is harsh, and each depth a
	// step lighter, as dark shows height by lighter surfaces (DARK_RULES).
	// 1 to 4 are dark enough for the danger ink to reach 3:1 on a menu (3): 3.01:1.
	'--sf-surface_page': 'var(--sf-surface-1)',
	'--sf-surface-0': '5 10 16',
	'--sf-surface-1': '26 32 40',
	'--sf-surface-2': '40 49 58',
	'--sf-surface-3': '50 59 71',
	'--sf-surface-4': '61 71 83',
	'--sf-surface-5': '93 107 122',
	'--sf-surface-6': '118 133 148',
	'--sf-surface-7': '148 163 177',
	'--sf-surface-8': '183 195 206',
	'--sf-surface-9': '218 226 234',
} satisfies TokenValues
