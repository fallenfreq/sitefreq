import { hasRole } from '#/services/session'
import { usePageThemesStore } from '#/stores/pageThemesStore'
import { DARK_MODE_KEPT_AS, DARK_THEME_CLASS, type KeptDarkMode } from '@sitefreq/shared/darkMode'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'

/**
 * Whether the page is light or dark, as a Pinia store: `isDarkMode` reads it and, set, changes it,
 * as DarkModeSwitch does, and the browser remembers it. Until then it's as the device asks. With
 * either of its two themes off, the page is light whatever was asked for, so what follows the store
 * needs no check of its own.
 */
export const useDarkModeStore = defineStore('darkMode', () => {
	const pageThemes = usePageThemesStore()
	const kept = keptDarkMode()
	const themes = shallowRef<{
		/** The light theme's class. None is the main theme, which the page has without a class. */
		light?: string | undefined
		/** The dark theme's class. */
		dark: string
	}>({ light: kept.light, dark: kept.dark })
	const isAvailable = computed(() => {
		const { light, dark } = themes.value
		return pageThemes.isThemeOn(dark) && (light === undefined || pageThemes.isThemeOn(light))
	})

	// The page's first script has put it in dark where that was chosen or the device asks for it. What
	// was asked for is kept while there's no dark mode.
	const startedDark = document.documentElement.classList.contains(kept.dark)
	const chosen = ref(kept.isDark)
	const isDarkMode = computed({
		get: () => (chosen.value ?? startedDark) && isAvailable.value,
		set: (dark: boolean) => {
			chosen.value = dark
		},
	})

	// The page wears one of the two, never both: on one element, the stylesheet's order would say
	// which wins. The first time, it may be dark by the first script and have no dark mode.
	watch(
		() => (isDarkMode.value ? themes.value.dark : themes.value.light),
		(worn, before = kept.dark) => {
			document.documentElement.classList.remove(before)
			if (worn !== undefined) document.documentElement.classList.add(worn)
		},
		{ immediate: true, flush: 'sync' },
	)
	watch([() => themes.value.light, () => themes.value.dark, chosen], ([light, dark, isDark]) =>
		keep({ light, dark, isDark }),
	)

	return {
		/** The two themes it changes between, as a DarkModeSwitch gives them. */
		themes,
		/** Whether it's dark; set, it changes to dark or light. */
		isDarkMode,
		/** Whether there's a dark mode to change to: both its themes are on. */
		isAvailable,
		/** Whether a switch for it shows: with none to change to, only to an admin. */
		isSwitchShown: computed(() => isAvailable.value || hasRole('admin')),
	}
})

// A browser set to block site data throws on any use of its storage. Nothing is then remembered.
function keep(darkMode: KeptDarkMode): void {
	try {
		localStorage.setItem(DARK_MODE_KEPT_AS, JSON.stringify(darkMode))
	} catch {
		// Not kept.
	}
}
function keptDarkMode(): KeptDarkMode {
	try {
		const kept: unknown = JSON.parse(localStorage.getItem(DARK_MODE_KEPT_AS) ?? 'null')
		if (isKept(kept)) return kept
	} catch {
		// None.
	}
	return { dark: DARK_THEME_CLASS }
}

// Another version of the app may have kept it.
const isKept = (value: unknown): value is KeptDarkMode =>
	typeof value === 'object'
	&& value !== null
	&& 'dark' in value
	&& typeof value.dark === 'string'
	&& (!('light' in value) || typeof value.light === 'string')
	&& (!('isDark' in value) || typeof value.isDark === 'boolean')
