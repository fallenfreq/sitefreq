<template>
	<SfSwitch v-model="store.isDarkMode" :disabled="store.isPinkMode" aria-label="Dark mode">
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
</template>

<script lang="ts">
/** A switch between the light and dark themes, for a site's nav or footer. */
export default {}
</script>

<script setup lang="ts">
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfSwitch from '#/components/ui/SfSwitch.vue'
import { useDarkModeStore } from '#/stores/darkModeStore'
const store = useDarkModeStore()
</script>
