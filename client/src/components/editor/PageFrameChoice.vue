<template>
	<!-- A setting, as Dark mode is. -->
	<SfMenuItem as="label">
		Page frame
		<template #end>
			<select
				class="sf sf-field"
				:value="store.page?.frameId ?? ''"
				:disabled="!frames"
				@change="onChoose"
			>
				<option value="">Default</option>
				<option v-for="frame in frames" :key="frame.pageId" :value="frame.pageId">
					{{ frame.name }}
				</option>
			</select>
		</template>
	</SfMenuItem>
</template>

<script setup lang="ts">
import SfMenuItem from '#/components/ui/SfMenuItem.vue'
import { useAllPages } from '#/services/pages'
import { useEditorStore } from '#/stores/editorStore'
import { computed, toRef } from 'vue'

// Which page frame the page open in the editor is shown in.
const props = defineProps<{
	/** Whether the menu it's in is open: the frames are asked for then. */
	isOpen: boolean
}>()
const store = useEditorStore()
const { data: pages } = useAllPages({ enabled: toRef(props, 'isOpen') })
const frames = computed(() => pages.value?.filter(({ isFrame }) => isFrame))

const onChoose = (event: Event) => {
	const { value } = event.target as HTMLSelectElement
	store.chooseFrame(value === '' ? null : Number(value))
}
</script>
