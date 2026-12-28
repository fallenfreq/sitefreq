<template>
	<ToolbarPanelItem v-model:open="open" icon="description" :tooltip="tooltip" align="start">
		<PictureDescription
			v-model:description="description"
			v-model:is-decoration="isDecoration"
			class="picture-description"
			@keydown.enter.prevent="open = false"
		/>
	</ToolbarPanelItem>
</template>

<script setup lang="ts">
import PictureDescription from '#/components/editor/PictureDescription.vue'
import type { ToolbarItemContext } from '#/editor/extensions/floatingToolbar/types'
import type { Editor } from '@tiptap/vue-3'
import { computed, ref } from 'vue'
import ToolbarPanelItem from './ToolbarPanelItem.vue'

const props = defineProps<{ editor: Editor; context: ToolbarItemContext; tooltip: string }>()
const open = ref(false)

// None at all is not said yet; an empty one is said to be decoration.
const alt = computed<string | null>(() => props.context.activeNode.attrs['alt'] ?? null)
const setAlt = (value: string | null) => {
	if (props.context.nodePos !== null)
		props.editor.commands.updateAttributesAt(props.context.nodePos, { alt: value })
}
const description = computed({
	get: () => alt.value ?? '',
	set: (words) => setAlt(words || null),
})
const isDecoration = computed({
	get: () => alt.value === '',
	set: (is) => setAlt(is ? '' : null),
})
</script>

<style scoped>
@layer ui {
	.picture-description {
		inline-size: min(20rem, 80vw);
	}
}
</style>
