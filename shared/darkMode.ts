// Dark mode's names, which each page's first script uses before the app is there
// (client/build/sitefreq.ts), and the app after it (client/src/stores/darkModeStore.ts).

/** The class of the theme dark mode shows, unless a DarkModeSwitch gives another. */
export const DARK_THEME_CLASS = 'theme-dark'

/** What localStorage holds dark mode under, as JSON. */
export const DARK_MODE_KEPT_AS = 'darkMode'

/** What a browser remembers of dark mode. */
export interface KeptDarkMode {
	/** The light theme's class. None is the main theme, which the page has without a class. */
	light?: string | undefined
	/** The dark theme's class. */
	dark: string
	/** Whether the person chose dark; none while they've left it to the device. */
	isDark?: boolean | undefined
}
