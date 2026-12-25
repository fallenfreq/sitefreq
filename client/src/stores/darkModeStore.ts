import { DARK_THEME_CLASS, THEMES, type Theme } from '#/constants/theme'
import { hasRole } from '#/services/session'
import { usePageThemesStore } from '#/stores/pageThemesStore'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

/**
 * Which theme the page shows, light or dark, as a Pinia store: `isDarkMode` reads it and, set,
 * changes it, as DarkModeSwitch does. It starts from the device's setting. With the dark theme off,
 * the page is light whatever was asked for, so what follows the store needs no check of its own.
 */
export const useDarkModeStore = defineStore('darkMode', () => {
	const pageThemes = usePageThemesStore()
	const isAvailable = computed(() => pageThemes.isThemeOn(DARK_THEME_CLASS))

	// What the device or the person asked for, kept while the dark theme is off. Starts from the OS
	// preference: index.html adds theme-dark before the app loads.
	const asked = ref<Theme>(
		document.documentElement.classList.contains(DARK_THEME_CLASS) ? 'dark' : 'light',
	)
	const mode = computed<Theme>(() =>
		asked.value === 'dark' && !isAvailable.value ? 'light' : asked.value,
	)
	watch(
		mode,
		(shown) => {
			for (const theme of THEMES)
				document.documentElement.classList.toggle(
					`theme-${theme}`,
					theme === shown && theme !== 'light',
				)
		},
		{ immediate: true, flush: 'sync' },
	)

	const isDarkMode = computed({
		get: () => mode.value === 'dark',
		set: (dark: boolean) => {
			asked.value = dark ? 'dark' : 'light'
		},
	})
	const isPinkMode = computed(() => mode.value === 'pink')

	// Secret pink mode: toggles back to whichever mode was on before.
	// eslint-disable-next-line vue/no-ref-object-reactivity-loss -- the mode as it was, on purpose
	let previousMode: Theme = asked.value
	function togglePinkMode(): void {
		if (isPinkMode.value) {
			asked.value = previousMode
			console.log('Secret pink mode deactivated')
		} else {
			previousMode = asked.value
			asked.value = 'pink'
			console.log('Secret pink mode activated')
		}
	}

	return {
		/** The theme it shows: `light`, `dark` or `pink`. */
		mode,
		/** Whether it's dark; set, it changes to dark or light. */
		isDarkMode,
		/** Whether there's a dark mode to change to: the dark theme is on. */
		isAvailable,
		/** Whether a switch for it shows: with none to change to, only to an admin. */
		isSwitchShown: computed(() => isAvailable.value || hasRole('admin')),
		/** Whether it's the hidden pink theme. */
		isPinkMode,
		/** Turns the pink theme on, or back off to the theme before it. */
		togglePinkMode,
	}
})
