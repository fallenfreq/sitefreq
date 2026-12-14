import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { MapMarkerItem } from '../components/map/AddMarkerSwitch.vue'

interface MarkerSheetItem {
	id: 'mapMarker'
	content: MapMarkerItem
}

export const useMarkerSheetStore = defineStore('somefreqMarkerSheet', () => {
	const sheetContent = ref<MarkerSheetItem | null>(null)
	const isSheetOpen = ref(false)

	const openSheet = (item: MarkerSheetItem) => {
		sheetContent.value = item
		isSheetOpen.value = true
	}

	const closeSheet = () => {
		isSheetOpen.value = false
		sheetContent.value = null
	}

	return {
		sheetContent,
		isSheetOpen,
		openSheet,
		closeSheet,
	}
})
