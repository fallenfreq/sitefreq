// Somefreq's hidden theme: Lilac as its light theme, turned on and off by a key (main.ts). The browser
// remembers it, as it does any theme of the dark mode switch's.
import { useDarkModeStore, usePageThemesStore } from '@sitefreq/client'
import { computed, type ComputedRef } from 'vue'

const LILAC = 'theme-lilac'

/** The light theme for Somefreq's dark mode switches: Lilac while it was turned on and the site has
 * it on, else the main theme. */
export function useLightTheme(): ComputedRef<string | undefined> {
	const darkMode = useDarkModeStore()
	const pageThemes = usePageThemesStore()
	return computed(() =>
		darkMode.themes.light === LILAC && pageThemes.isThemeOn(LILAC) ? LILAC : undefined,
	)
}

/** Shows Lilac, in light, or takes it off when it's shown. Nothing happens where the site doesn't have
 * it on. */
export function toggleLilac(): void {
	const darkMode = useDarkModeStore()
	const isShown = darkMode.themes.light === LILAC && !darkMode.isDarkMode
	if (!isShown && !usePageThemesStore().isThemeOn(LILAC)) return
	darkMode.themes = { ...darkMode.themes, light: isShown ? undefined : LILAC }
	if (!isShown) darkMode.isDarkMode = false
}
