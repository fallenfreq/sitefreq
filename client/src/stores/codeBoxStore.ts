import { keepInBrowser, keptInBrowser } from '#/utils/keptInBrowser'
import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

const KEPT_AS = 'wrapsCode'

/** How whoever is writing likes to read code: one choice for every code box, which the browser remembers. */
export const useCodeBoxStore = defineStore('codeBox', () => {
	/** A line too long for its box goes on underneath, instead of scrolling. */
	const wraps = ref(keptInBrowser(KEPT_AS) === 'true')
	watch(wraps, (on) => keepInBrowser(KEPT_AS, String(on)))
	return { wraps }
})
