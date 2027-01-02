<template>
	<SfMenuItem
		:pressed="codeBox.showsScrollbars"
		@click="codeBox.showsScrollbars = !codeBox.showsScrollbars"
	>
		<MaterialIcon>swap_vert</MaterialIcon>
		Show scrollbars
	</SfMenuItem>
</template>

<script setup lang="ts">
import MaterialIcon from '#/components/ui/MaterialIcon.vue'
import SfMenuItem from '#/components/ui/SfMenuItem.vue'
import { useCodeBoxStore } from '#/stores/codeBoxStore'

// In a menu's <li>: a code field's menu, and the editor's for the code view.
const codeBox = useCodeBoxStore()
</script>
