import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

/**
 * Which themes are on in the page as it's drawn, an admin's unpublished changes included, as a Pinia
 * store. For what relies on a theme: `isThemeOn('theme-dark')`, by the theme's class. It holds
 * nothing else about themes.
 */
export const usePageThemesStore = defineStore('pageThemes', () => {
	// As the stylesheet says, each time what the page is drawn with changes (pageStylesheet.ts). None
	// where it doesn't say: one an older release built, until an admin's next visit builds it again,
	// or one that didn't load.
	const classes = shallowRef<ReadonlySet<string>>()
	return {
		/** The classes of the themes that are on; none when the stylesheet doesn't say. */
		classes,
		/** Whether the theme with this class is on; taken to be when the stylesheet doesn't say. */
		isThemeOn: (themeClass: string): boolean => classes.value?.has(themeClass) ?? true,
	}
})
