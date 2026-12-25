<template>
	<SfSwitch
		v-if="store.isAvailable"
		v-model="store.isDarkMode"
		:disabled="store.isPinkMode"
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
	<SfTooltip v-else-if="store.isSwitchShown" v-slot="{ described }" :text="WHY_NOT">
		<SfSwitch disabled aria-label="Dark mode" v-bind="{ ...described, ...$attrs }">
			<template #thumb>
				<MaterialIcon>light_mode</MaterialIcon>
			</template>
		</SfSwitch>
	</SfTooltip>
</template>

<script lang="ts">
/**
 * A switch between the light and dark themes, for a site's nav or footer. With the dark theme off,
 * visitors see none, and an admin one that can't be pressed, which says why.
 */
export default {}
</script>

<script setup lang="ts">
import SfTooltip from '#/components/SfTooltip.vue'
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfSwitch from '#/components/ui/SfSwitch.vue'
import { useDarkModeStore } from '#/stores/darkModeStore'

defineOptions({ inheritAttrs: false })
const store = useDarkModeStore()
const WHY_NOT = "Dark is off, so visitors don't see this switch"
</script>
