<template>
	<SfSwitch
		v-if="store.isAvailable"
		v-model="store.isDarkMode"
		aria-label="Dark mode"
		v-bind="$attrs"
	>
		<template #thumb="{ on }">
			<MaterialIcon>{{ on ? 'dark_mode' : 'light_mode' }}</MaterialIcon>
		</template>
		<template #off>
			<MaterialIcon>light_mode</MaterialIcon>
		</template>
		<template #on>
			<MaterialIcon>dark_mode</MaterialIcon>
		</template>
	</SfSwitch>
	<SfTooltip v-else-if="store.isSwitchShown" v-slot="{ described }" :text="whyNot">
		<SfSwitch disabled aria-label="Dark mode" v-bind="{ ...described, ...$attrs }">
			<template #thumb>
				<MaterialIcon>light_mode</MaterialIcon>
			</template>
		</SfSwitch>
	</SfTooltip>
</template>

<script lang="ts">
/**
 * A switch between a light and a dark theme, for a site's nav or footer:
 * `<DarkModeSwitch light="theme-sand" dark="theme-dusk" />`. The page wears one of the two at a time,
 * and the browser remembers which was chosen. With either of them off, visitors see no switch, and an
 * admin one that can't be pressed, which says why. Two on one page are given the same themes.
 */
export default {}
</script>

<script setup lang="ts">
import SfTooltip from '#/components/SfTooltip.vue'
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfSwitch from '#/components/ui/SfSwitch.vue'
import { useDarkModeStore } from '#/stores/darkModeStore'
import { usePageThemesStore } from '#/stores/pageThemesStore'
import { DARK_THEME_CLASS } from '@sitefreq/shared/darkMode'
import { computed, watch } from 'vue'

defineOptions({ inheritAttrs: false })
const { light, dark = DARK_THEME_CLASS } = defineProps<{
	/** The light theme's class. Without it, the site's main theme. */
	light?: string | undefined
	/** The dark theme's class. Without it, `theme-dark`, Sitefreq's Dark. */
	dark?: string
}>()

const store = useDarkModeStore()
const pageThemes = usePageThemesStore()
watch(
	() => [light, dark],
	() => {
		store.themes = { light, dark }
	},
	{ immediate: true, flush: 'sync' },
)

const whyNot = computed(() => {
	const off = pageThemes.isThemeOn(store.themes.dark) ? 'light' : 'dark'
	return `The ${off} theme is off, so visitors don't see this switch`
})
</script>
