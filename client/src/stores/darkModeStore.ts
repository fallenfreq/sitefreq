import { hasRole } from '#/services/session'
import { usePageThemesStore } from '#/stores/pageThemesStore'
import { DARK_MODE_KEPT_AS, type KeptDarkMode } from '@sitefreq/shared/darkMode'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

/**
 * Whether the page is light or dark, as a Pinia store: `isDarkMode` reads it and, set, changes it,
 * as DarkModeSwitch does, and the browser remembers it. Until then it's as the device asks. It
 * changes between the site's light and dark themes, which an admin picks on the themes page; with no
 * dark one the page is light whatever was asked for, so what follows the store needs no check of its
 * own.
 */
export const useDarkModeStore = defineStore('darkMode', () => {
	const pageThemes = usePageThemesStore()
	const kept = keptDarkMode()
	const chosen = ref(kept.isDark)
	const ownLight = ref(kept.light)

	const isAvailable = computed(() => pageThemes.dark !== undefined)
	// What was asked for is kept while there's no dark mode.
	const asked = matchMedia('(prefers-color-scheme: dark)').matches
	const isDarkMode = computed({
		get: () => (chosen.value ?? asked) && isAvailable.value,
		set: (dark: boolean) => {
			chosen.value = dark
		},
	})

	// An admin's unpublished changes are drawn as the site would be, or their own light theme would
	// hide the one they pick. Nor does it count as the site's dark one, or light and dark would be the
	// same.
	const light = computed(() => {
		const { drawn, dark } = pageThemes
		const own = ownLight.value
		const isOwnUsed =
			own !== undefined && own !== dark && !drawn?.isPreview && drawn?.on.includes(own)
		return isOwnUsed ? own : drawn?.light
	})

	// The page wears one of the two, never both: on one element, the stylesheet's order would say
	// which wins. The main theme needs no class. The page's first script has done the same already.
	watch(
		() => {
			const theme = isDarkMode.value ? pageThemes.dark : light.value
			return theme === pageThemes.drawn?.on[0] ? undefined : theme
		},
		(worn, before) => {
			const { classList } = document.documentElement
			if (before !== undefined) classList.remove(before)
			if (worn !== undefined) classList.add(worn)
		},
		{ immediate: true, flush: 'sync' },
	)
	watch([ownLight, chosen], () => keep({ light: ownLight.value, isDark: chosen.value }))

	return {
		/** Whether it's dark; set, it changes to dark or light. */
		isDarkMode,
		/** The class of a light theme of this person's own, in place of the site's; none while they have
		 * the site's. It counts only while the site has that theme on. */
		ownLight,
		/** Whether there's a dark mode to change to: the site has a dark theme. */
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
	return {}
}

// Another version of the app may have kept it.
const isKept = (value: unknown): value is KeptDarkMode =>
	typeof value === 'object'
	&& value !== null
	&& (!('light' in value) || typeof value.light === 'string')
	&& (!('isDark' in value) || typeof value.isDark === 'boolean')
