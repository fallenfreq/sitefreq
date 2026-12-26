// Dark mode's names, which each page's first script uses before the app is there
// (client/build/sitefreq.ts), and the app after it (client/src/stores/darkModeStore.ts).

/** The class of Sitefreq's Dark: the dark theme, where the stylesheet doesn't say which is. */
export const DARK_THEME_CLASS = 'theme-dark'

/** What localStorage holds dark mode under, as JSON. */
export const DARK_MODE_KEPT_AS = 'darkMode'

/** What a browser remembers of dark mode. */
export interface KeptDarkMode {
	/** The classes of the person's own light and dark themes; each none while they have the site's. */
	ownLight?: string | undefined
	ownDark?: string | undefined
	/** Whether the person chose dark; none while they've left it to the device. */
	isDark?: boolean | undefined
}
