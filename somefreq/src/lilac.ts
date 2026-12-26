// Somefreq's hidden key: Lilac as the light theme of whoever presses it (main.ts), and off again. The
// browser remembers it.
import { useDarkModeStore, usePageThemesStore } from '@sitefreq/client'

const LILAC = 'theme-lilac'

/** Shows Lilac, in light, or goes back to the site's light theme when it's shown. Nothing happens where
 * the site doesn't have it on. */
export function toggleLilac(): void {
	const darkMode = useDarkModeStore()
	if (!usePageThemesStore().isThemeOn(LILAC)) return
	const isShown = darkMode.ownLight === LILAC && !darkMode.isDarkMode
	darkMode.pickOwn('light', isShown ? undefined : LILAC)
	if (!isShown) darkMode.isDarkMode = false
}
