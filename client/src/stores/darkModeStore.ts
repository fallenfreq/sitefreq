import { hasRole } from '#/services/session'
import { usePageThemesStore } from '#/stores/pageThemesStore'
import { DARK_MODE_KEPT_AS, type KeptDarkMode } from '@sitefreq/shared/darkMode'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

/**
 * Whether the page is light or dark, as a Pinia store: `isDarkMode` reads it and, set, changes it,
 * as DarkModeSwitch does, and the browser remembers it. Until then it's as the device asks. It
 * changes between the site's light and dark themes, which an admin picks on the themes page, or the
 * person's own (`pickOwn`); with no dark one the page is light whatever was asked for, so
 * what follows the store needs no check of its own.
 */
export const useDarkModeStore = defineStore('darkMode', () => {
	const pageThemes = usePageThemesStore()
	// Light, with nothing kept, until `start`: drawn the same anywhere, as a page drawn ahead of time
	// can't know the visitor's choice, and the first render in the browser must match it.
	const chosen = ref<boolean>()
	// As picked, whether or not the site still has them on.
	const ownPicks = ref<{ light: string | undefined; dark: string | undefined }>({
		light: undefined,
		dark: undefined,
	})
	const asked = ref(false)

	const siteThemes = computed(() => ({ light: pageThemes.drawn?.light, dark: pageThemes.dark }))
	const isOneForBoth = ({
		light,
		dark,
	}: {
		light: string | undefined
		dark: string | undefined
	}) => (light ?? siteThemes.value.light) === (dark ?? siteThemes.value.dark)
	const NONE = { light: undefined, dark: undefined }
	// Those of the person's own that count: the site has them on, and the two it comes to differ, as the
	// site's do.
	const ownCounted = computed(() => {
		const ifOn = (picked: string | undefined) =>
			picked !== undefined && pageThemes.drawn?.on.includes(picked) ? picked : undefined
		const picks = { light: ifOn(ownPicks.value.light), dark: ifOn(ownPicks.value.dark) }
		return isOneForBoth(picks) ? NONE : picks
	})
	// None over an admin's unpublished changes, which are drawn as the site would be, or their own
	// themes would hide what they pick.
	const own = computed(() => (pageThemes.drawn?.isPreview ? NONE : ownCounted.value))
	const themes = computed(() => ({
		light: own.value.light ?? siteThemes.value.light,
		dark: own.value.dark ?? siteThemes.value.dark,
	}))

	const isAvailable = computed(() => themes.value.dark !== undefined)
	// What was asked for is kept while there's no dark mode.
	const isDarkMode = computed({
		get: () => (chosen.value ?? asked.value) && isAvailable.value,
		set: (dark: boolean) => {
			chosen.value = dark
		},
	})

	// The browser's part, started by the platform as the app starts in the browser: until then the
	// page wears the theme the page's first script gave it, which comes to the same.
	function start(): void {
		const kept = keptDarkMode()
		chosen.value = kept.isDark
		ownPicks.value = { light: kept.ownLight, dark: kept.ownDark }
		asked.value = matchMedia('(prefers-color-scheme: dark)').matches
		// The page wears one of the two, never both: on one element, the stylesheet's order would say
		// which wins. The main theme needs no class. A change cross-fades the whole page in one go, so
		// every colour changes together; the first, as the app starts, is at once.
		let isStarted = false
		watch(
			() => {
				const theme = isDarkMode.value ? themes.value.dark : themes.value.light
				return theme === pageThemes.drawn?.on[0] ? undefined : theme
			},
			(worn, before) => {
				const wear = () => {
					const { classList } = document.documentElement
					if (before !== undefined) classList.remove(before)
					if (worn !== undefined) classList.add(worn)
				}
				if (isStarted) crossFade(wear)
				else wear()
				isStarted = true
			},
			{ immediate: true, flush: 'sync' },
		)
		watch([ownPicks, chosen], () => {
			const { light, dark } = ownPicks.value
			keep({ ownLight: light, ownDark: dark, isDark: chosen.value })
		})
		// What another tab remembers, this one takes, or it would write the old back.
		window.addEventListener('storage', ({ key }) => {
			if (key !== DARK_MODE_KEPT_AS) return
			const now = keptDarkMode()
			ownPicks.value = { light: now.ownLight, dark: now.ownDark }
			chosen.value = now.isDark
		})
	}

	return {
		/** Whether it's dark; set, it changes to dark or light. */
		isDarkMode,
		/** The class of this person's own light theme, in place of the site's; none while they have the
		 * site's, as when it no longer has that theme on. */
		ownLight: computed(() => own.value.light),
		/** The same for a dark one. */
		ownDark: computed(() => own.value.dark),
		/** Picks this person's own light or dark theme, by class; none goes back to the site's. Never one
		 * theme for both: where the other is the same, that one goes back to the site's. */
		pickOwn(mode: 'light' | 'dark', themeClass: string | undefined) {
			const picks = { ...ownCounted.value, [mode]: themeClass }
			if (isOneForBoth(picks)) picks[mode === 'light' ? 'dark' : 'light'] = undefined
			ownPicks.value = picks
		},
		/** The class of the light theme it changes to, the person's own or the site's. */
		light: computed(() => themes.value.light),
		/** The class of the dark one; none where there's no dark mode. */
		dark: computed(() => themes.value.dark),
		/** Whether there's a dark mode to change to. */
		isAvailable,
		/** Whether a switch for it shows: with none to change to, only to an admin. */
		isSwitchShown: computed(() => isAvailable.value || hasRole('admin')),
		/** Follows the browser from now on: the choice it keeps, what the device asks for, other tabs,
		 * and the theme on the page. The platform calls it once, as the app starts in the browser. */
		start,
	}
})

// A browser without view transitions changes at once.
function crossFade(change: () => void): void {
	if ('startViewTransition' in document) document.startViewTransition(change)
	else change()
}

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
	&& (!('ownLight' in value) || typeof value.ownLight === 'string')
	&& (!('ownDark' in value) || typeof value.ownDark === 'string')
	&& (!('isDark' in value) || typeof value.isDark === 'boolean')
