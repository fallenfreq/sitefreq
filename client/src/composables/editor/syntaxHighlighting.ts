import { useDarkModeStore } from '#/stores/darkModeStore'
import { onMounted, onUnmounted, ref, watch } from 'vue'

import lightTheme from 'highlight.js/styles/base16/ros-pine-dawn.min.css?url'
import darkTheme from 'highlight.js/styles/base16/ros-pine-moon.min.css?url'

const useSyntaxHighlighting = () => {
	const darkModeStore = useDarkModeStore()
	const themeLink = ref<HTMLLinkElement | null>(null)

	const updateHighlightTheme = (isDark: boolean) => {
		if (!themeLink.value) {
			themeLink.value = document.createElement('link')
			themeLink.value.rel = 'stylesheet'
			themeLink.value.type = 'text/css'
			document.head.appendChild(themeLink.value)
		}

		themeLink.value.href = isDark ? darkTheme : lightTheme
	}
	watch(
		() => darkModeStore.isDarkMode,
		(newVal) => {
			updateHighlightTheme(newVal)
		},
	)

	onMounted(() => {
		updateHighlightTheme(darkModeStore.isDarkMode)
	})

	onUnmounted(() => {
		if (themeLink.value) {
			themeLink.value.remove()
			themeLink.value = null
		}
	})
}

export { useSyntaxHighlighting }
