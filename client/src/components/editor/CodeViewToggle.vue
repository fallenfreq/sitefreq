<template>
	<!-- Quiet, as the editor bar's other buttons are. -->
	<ToolbarButton
		tooltip="Code view"
		:icon="editorStore.isCodeView ? 'text_fields' : 'code'"
		:loudness="1"
		:pressed="editorStore.isCodeView"
		@click="editorStore.toggleCodeView"
	/>
</template>

<script setup lang="ts">
import { useEditorStore } from '#/stores/editorStore'
import ToolbarButton from './toolbar/ToolbarButton.vue'

const editorStore = useEditorStore()
</script>
