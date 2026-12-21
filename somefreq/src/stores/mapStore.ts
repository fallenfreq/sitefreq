import { defineStore } from 'pinia'
import { ref, type Ref } from 'vue'

export const useMapStore = defineStore('somefreqMap', () => {
	const map: Ref<google.maps.Map | null> = ref(null)

	function setMap(newMap: google.maps.Map | null) {
		map.value = newMap
	}

	const defaultCenter: google.maps.LatLngLiteral = {
		lat: 53.8175053,
		lng: -3.0356748,
	}

	const userLocation: Ref<google.maps.LatLngLiteral | null> = ref(null)

	function setUserLocation(newLocation: google.maps.LatLngLiteral | null) {
		userLocation.value = newLocation
	}

	function centerMapOnUser() {
		if (map.value && userLocation.value) {
			map.value.setCenter(userLocation.value)
		}
	}

	// Google Maps refused the map's key (billing off, an address the key doesn't allow). It says so
	// once, as it loads, and it loads once a page: kept so a later visit to the map knows too.
	const refusedByGoogle = ref(false)

	return {
		map,
		setMap,
		userLocation,
		setUserLocation,
		centerMapOnUser,
		defaultCenter,
		refusedByGoogle,
	}
})
