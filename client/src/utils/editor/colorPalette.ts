import { choiceLabel, useThemeTokensStore } from '#/stores/themeTokensStore'
import { findToken } from '@sitefreq/design-system/tokens'
import { computed } from 'vue'

/**
 * A theme colour as its names, kept from the class it's read from to the class it's written as:
 * `primary-5` and alpha step `3` are `sf-color-primary-5 sf-color-alpha-3` on text. Never a
 * colour value, so nothing has to be read back (docs/editor.md,
 * "Colours").
 */
export interface ThemeColor {
	/** The colour's name in the theme: its variable without `--sf-` (`primary-5`, `danger`). */
	color: string
	/** The alpha step's name (`3` for `--sf-alpha-3`), or null for solid. */
	alpha: string | null
}

export interface PaletteShade {
	key: string
	/** The colour's name in the theme (`primary-5`). */
	name: string
	deprecated: boolean
}

export interface PaletteFamily {
	key: string
	shades: PaletteShade[]
}

export interface AlphaStep {
	/** The step's name (`3` for `--sf-alpha-3`). */
	name: string
	/** How much it shows (`45%`), marked when it's deprecated. */
	label: string
}

/**
 * The colour a theme colour paints, for a swatch. Its variables, so the theme draws it. Solid is
 * the colour's own alpha where the spec gives it one (`--sf-border_alpha` for
 * `--sf-border_color`), as its class draws it.
 */
export const swatchColor = ({ color, alpha }: ThemeColor): string => {
	const strength = findToken(`--sf-${color}`)?.strength
	const own = strength ? `var(${strength}, 1)` : '1'
	return `rgb(var(--sf-${color}) / ${alpha ? `var(--sf-alpha-${alpha})` : own})`
}

/** A theme colour from a block's classes, by the prefix of its kind (`sf-bg-`, `sf-shadow-color-`). */
export const readThemeColor = (
	classes: string,
	colorPrefix: string,
	alphaPrefix: string,
): ThemeColor | null => {
	// A prefix with no name after it (`sf-color-`) names no colour or step.
	const names = classes.split(/\s+/)
	const color = names.find(
		(c) => c.startsWith(colorPrefix) && !c.startsWith(alphaPrefix) && c !== colorPrefix,
	)
	if (!color) return null
	const alpha = names.find((c) => c.startsWith(alphaPrefix) && c !== alphaPrefix)
	return {
		color: color.slice(colorPrefix.length),
		alpha: alpha ? alpha.slice(alphaPrefix.length) : null,
	}
}

/** A theme colour's classes, by the prefix of its kind. */
export const themeColorClasses = (
	{ color, alpha }: ThemeColor,
	colorPrefix: string,
	alphaPrefix: string,
): string[] => [`${colorPrefix}${color}`, ...(alpha ? [`${alphaPrefix}${alpha}`] : [])]

// The enabled themes' colours and alpha steps, from the store's choices given the colour the block
// wears. A colour is a family and a shade: `--sf-primary-5` is family `primary`, shade `5`; one with
// no number (`--sf-fg_primary`) is a family of one. A token pointing at another
// (`--sf-primary: var(--sf-primary-4)`) is offered by its own name, so a choice of it follows the
// theme.
export function useColorPalette(worn: () => ThemeColor | null) {
	const store = useThemeTokensStore()

	const families = computed<PaletteFamily[]>(() => {
		const groups: Record<string, PaletteShade[]> = {}
		for (const { name, deprecated } of store.colourChoices(worn()?.color ?? null)) {
			const match = name.match(/^(.+)-(\d+)$/)
			const familyKey = match ? match[1]! : name
			const key = match ? match[2]! : name
			;(groups[familyKey] ??= []).push({ key, name, deprecated })
		}
		// In the store's order: a family's steps, then a colour of its own name (`primary`).
		return Object.entries(groups).map(([key, shades]) => ({ key, shades }))
	})

	// Lowest alpha first, as the slider runs to solid.
	const alphaSteps = computed<AlphaStep[]>(() =>
		store
			.rangeChoices('alpha', worn()?.alpha ?? null)
			.flatMap(({ name, value, deprecated }) => {
				const amount = Number(value)
				return isNaN(amount) ? [] : [{ name, amount, deprecated }]
			})
			.sort((a, b) => a.amount - b.amount)
			.map(({ name, amount, deprecated }) => ({
				name,
				label: choiceLabel(`${Math.round(amount * 100)}%`, deprecated),
			})),
	)

	function findShade(name: string): { family: PaletteFamily; shadeIndex: number } | null {
		for (const family of families.value) {
			const shadeIndex = family.shades.findIndex((s) => s.name === name)
			if (shadeIndex >= 0) return { family, shadeIndex }
		}
		return null
	}

	return { families, alphaSteps, findShade }
}
