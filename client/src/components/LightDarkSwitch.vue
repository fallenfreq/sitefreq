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
	<SfTooltip
		v-else-if="store.isSwitchShown"
		v-slot="{ described }"
		text="The site has no dark theme, so visitors don't see this switch"
	>
		<SfSwitch disabled aria-label="Dark mode" v-bind="{ ...described, ...$attrs }">
			<template #thumb>
				<MaterialIcon>light_mode</MaterialIcon>
			</template>
		</SfSwitch>
	</SfTooltip>
</template>

<script setup lang="ts">
import SfTooltip from '#/components/SfTooltip.vue'
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfSwitch from '#/components/ui/SfSwitch.vue'
import { useDarkModeStore } from '#/stores/darkModeStore'

// The dark mode switch alone, as the editor's menu has it: a site's DarkModeSwitch opens a list too.
defineOptions({ inheritAttrs: false })
const store = useDarkModeStore()
</script>
