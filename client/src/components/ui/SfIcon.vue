<template>
	<MaterialIcon>{{ icons[name] }}</MaterialIcon>
</template>

<script setup lang="ts">
import MaterialIcon from '#/components/ui/MaterialIcon.vue'

// The app's icons by name, each a Material Symbol: the one icon set the toolbar, the nav and
// pages use.
const icons = {
	plus: 'add',
	'arrow-left': 'arrow_back',
	'three-dot': 'more_vert',
	'drag-handle': 'drag_indicator',
	check: 'check',
	x: 'close',
	spinner: 'progress_activity',
	edit: 'edit',
	trash: 'delete',
	settings: 'settings',
	eye: 'visibility',
	'eye-off': 'visibility_off',
	'chevron-down': 'expand_more',
	'full-screen': 'open_in_full',
	'exit-full-screen': 'close_fullscreen',
} as const

export type IconName = keyof typeof icons

defineProps<{ name: IconName }>()
</script>
