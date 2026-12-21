import { useThemeTokensStore } from '#/stores/themeTokensStore'
import type { Leading, LookSetting, Size } from '@sitefreq/design-system/textLooks'
import { computed } from 'vue'

// The Font tool's looks, each a step name or none.
export const FONT_SETTINGS = [
	'fontFamily',
	'fontSize',
	'lineHeight',
	'letterSpacing',
] as const satisfies readonly LookSetting[]
export type FontSetting = (typeof FONT_SETTINGS)[number]
export type FontLooks = Record<FontSetting, string | null>

// Auto-pair: when a font size is picked, this leading is applied automatically.
// User can override with the leading chips afterwards.
export const SIZE_TO_LEADING: Record<Size, Leading> = {
	xs: 'normal',
	sm: 'normal',
	base: 'normal',
	lg: 'relaxed',
	xl: 'relaxed',
	'2xl': 'snug',
	'3xl': 'snug',
	'4xl': 'tight',
	'5xl': 'tight',
	'6xl': 'none',
	'7xl': 'none',
	'8xl': 'none',
	'9xl': 'none',
}

// Each setting's choices from the theme's steps, given the steps the block wears.
export function useFontPalette(worn: () => Readonly<FontLooks>) {
	const store = useThemeTokensStore()

	const families = computed(() => store.rangeChoices('font', worn().fontFamily))
	const sizes = computed(() => store.rangeChoices('text', worn().fontSize))
	const leading = computed(() => store.rangeChoices('leading', worn().lineHeight))
	const tracking = computed(() => store.rangeChoices('tracking', worn().letterSpacing))

	return { families, sizes, leading, tracking }
}
