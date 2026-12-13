<template>
	<ToolbarRevealInput
		icon-name="edit"
		:tooltip="tooltip"
		placeholder="https://example.com/image.png"
		:initial-url="initialUrl"
		:on-apply="applyUrl"
	/>
</template>

<script setup lang="ts">
import type { ToolbarItemContext } from '#/editor/extensions/floatingToolbar/types'
import type { Editor } from '@tiptap/vue-3'
import { computed } from 'vue'
import ToolbarRevealInput from './ToolbarRevealInput.vue'

const props = defineProps<{ editor: Editor; context: ToolbarItemContext; tooltip: string }>()

const initialUrl = computed(() => (props.context.activeNode.attrs['src'] as string) ?? '')

const applyUrl = (url: string) =>
	props.context.nodePos !== null
	&& props.editor.chain().focus().updateAttributesAt(props.context.nodePos, { src: url }).run()
</script>
