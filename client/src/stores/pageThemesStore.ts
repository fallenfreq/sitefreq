import { DARK_THEME_CLASS } from '@sitefreq/shared/darkMode'
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'

/**
 * Which themes are on in the page as it's drawn, an admin's unpublished changes included, as a Pinia
 * store. For what relies on a theme: `isThemeOn('theme-dark')`, by the theme's class. It holds
 * nothing else about themes than which are on, and which two of them are the light and the dark one.
 */
export const usePageThemesStore = defineStore('pageThemes', () => {
	// As the stylesheet says, each time what the page is drawn with changes (pageStylesheet.ts). None
	// where it doesn't say: one that didn't load, or that an older release built, until an admin's next
	// visit builds it again.
	const drawn = shallowRef<{
		/** Those that are on, by their classes, the main theme first. */
		on: readonly string[]
		/** The light one's class; none when it isn't said. */
		light: string | undefined
		/** The dark one's class; none on a site with no dark mode. */
		dark: string | undefined
		/** Whether they're an admin's unpublished changes. */
		isPreview: boolean
	}>()
	return {
		/** What the stylesheet says; none when it doesn't. */
		drawn,
		/** The class of the site's dark theme; none when it has no dark mode. Taken to be Sitefreq's Dark
		 * when the stylesheet doesn't say. */
		dark: computed(() => (drawn.value ? drawn.value.dark : DARK_THEME_CLASS)),
		/** Whether the theme with this class is on; taken to be when the stylesheet doesn't say. */
		isThemeOn: (themeClass: string): boolean => drawn.value?.on.includes(themeClass) ?? true,
	}
})
