<template>
	<!-- The switch is the box's button to close it only, so a press still switches. -->
	<SfPopover v-model:open="isOpen" align="end">
		<template #trigger="trigger">
			<LightDarkSwitch
				v-bind="mergeProps(trigger, $attrs)"
				popovertargetaction="hide"
				@contextmenu.prevent="open"
			/>
		</template>
		<OwnThemes v-if="wasOpened" />
	</SfPopover>
</template>

<script lang="ts">
/**
 * A switch between the site's light and dark themes, for a site's nav or footer. An admin picks the
 * two on the themes page, and the browser remembers which was chosen. On a site with no dark theme
 * visitors see no switch, and an admin one that can't be pressed, which says why. A right click on
 * it opens a list where anyone picks a light and a dark theme of their own, which their browser
 * remembers.
 */
export default {}
</script>

<script setup lang="ts">
import LightDarkSwitch from '#/components/LightDarkSwitch.vue'
import OwnThemes from '#/components/OwnThemes.vue'
import SfPopover from '#/components/ui/SfPopover.vue'
import { useDarkModeStore } from '#/stores/darkModeStore'
import { mergeProps, ref, watch } from 'vue'

defineOptions({ inheritAttrs: false })
const isOpen = ref(false)
// The list is made, and the themes asked for, the first time it's opened. It stays then: taken out as
// it closes, it would take the focus with it, which the browser gives back to the switch.
const wasOpened = ref(false)
function open() {
	wasOpened.value = true
	isOpen.value = true
}
// Going back to a site with no dark theme takes the switch away, and what the box is placed by.
const store = useDarkModeStore()
watch(
	() => store.isSwitchShown,
	(isShown) => {
		if (!isShown) isOpen.value = false
	},
)
</script>
