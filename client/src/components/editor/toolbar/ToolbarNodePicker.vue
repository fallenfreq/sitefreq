<template>
	<ToolbarPanelItem
		v-model:open="open"
		:icon="iconName"
		:tooltip="tooltip"
		align="end"
		max-height="240px"
	>
		<template v-if="open">
			<!-- A press keeps the editor's focus; Enter and Space pick too. -->
			<SfMenu v-if="computedItems.length">
				<li v-for="item in computedItems" :key="item.label">
					<SfMenuItem
						class="picker-item"
						:current="item.active"
						@mousedown.prevent
						@click="select(item)"
					>
						<span
							v-if="item.iconName"
							class="material-symbols-rounded sf-icon"
							aria-hidden="true"
							>{{ item.iconName }}</span
						>
						{{ item.label }}
					</SfMenuItem>
				</li>
			</SfMenu>
			<div v-else class="picker-empty sf-loudness-1 sf-size-xs">No compatible types</div>
		</template>
	</ToolbarPanelItem>
</template>

<script setup lang="ts">
import SfMenu from '#/components/ui/SfMenu.vue'
import SfMenuItem from '#/components/ui/SfMenuItem.vue'
import type { ToolbarItemContext } from '#/editor/extensions/floatingToolbar/types'
import type { Editor } from '@tiptap/vue-3'
import { computed, ref } from 'vue'
import ToolbarPanelItem from './ToolbarPanelItem.vue'

export interface NodePickerItem {
	label: string
	// None where the names say it all (a code block's languages).
	iconName?: string
	active: boolean
	action: () => void
}

const props = defineProps<{
	editor: Editor
	context: ToolbarItemContext
	iconName: string
	tooltip: string
	getItems: (editor: Editor, context: ToolbarItemContext) => NodePickerItem[]
}>()

const open = ref(false)

// Worked out only while the menu is open, the only time the list is drawn: it checks every block
// type, and the toolbar updates after every change.
const computedItems = computed(() => props.getItems(props.editor, props.context))

const select = (item: NodePickerItem) => {
	item.action()
	open.value = false
}
</script>

<style scoped>
@layer ui {
	.picker-item {
		user-select: none;
	}

	.picker-empty {
		padding: var(--sf-padding);
		text-align: center;
	}
}
</style>
