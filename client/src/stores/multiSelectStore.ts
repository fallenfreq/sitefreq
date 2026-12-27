import { type NodePosition } from '#/utils/editor/editorUtils'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useMultiSelectStore = defineStore('multiSelect', () => {
	const positions = ref<NodePosition[]>([])

	const sync = (newPositions: NodePosition[]) => {
		positions.value = newPositions
	}

	return { positions, sync }
})
