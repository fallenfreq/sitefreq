import type { Theme } from '#/constants/theme'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/**
 * Which theme the page shows, light or dark, as a Pinia store: `isDarkMode` reads it and, set,
 * changes it, as DarkModeSwitch does. It starts from the device's setting.
 * @category Keys and dark mode
 */
export const useDarkModeStore = defineStore('darkMode', () => {
	// Starts from the OS preference: index.html adds theme-dark before the app loads.
	const mode = ref<Theme>(
		document.documentElement.classList.contains('theme-dark') ? 'dark' : 'light',
	)

	function setMode(next: Theme) {
		const root = document.documentElement.classList
		root.remove(`theme-${mode.value}`)
		if (next !== 'light') root.add(`theme-${next}`)
		mode.value = next
	}

	const isDarkMode = computed({
		get: () => mode.value === 'dark',
		set: (dark: boolean) => setMode(dark ? 'dark' : 'light'),
	})
	const isPinkMode = computed(() => mode.value === 'pink')

	// Secret pink mode: toggles back to whichever mode was on before.
	// eslint-disable-next-line vue/no-ref-object-reactivity-loss -- the mode as it was, on purpose
	let previousMode: Theme = mode.value
	function togglePinkMode(): void {
		if (isPinkMode.value) {
			setMode(previousMode)
			console.log('Secret pink mode deactivated')
		} else {
			previousMode = mode.value
			setMode('pink')
			console.log('Secret pink mode activated')
		}
	}

	return {
		/** The theme it shows: `light`, `dark` or `pink`. */
		mode,
		/** Whether it's dark; set, it changes to dark or light. */
		isDarkMode,
		/** Whether it's the hidden pink theme. */
		isPinkMode,
		/** Turns the pink theme on, or back off to the theme before it. */
		togglePinkMode,
	}
})
