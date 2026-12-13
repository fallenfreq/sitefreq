<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, toRaw, watch } from 'vue'
import { useMapStore } from '../../stores/mapStore'

const mapStore = useMapStore()
const customPin = ref<HTMLDivElement | null>(null)

if (!mapStore.map) {
	throw new Error('Map not found in store.')
}

let currentLocationMarker: google.maps.marker.AdvancedMarkerElement | null = null
let watchId: number | null = null

const updateLocationMarker = async (position: GeolocationPosition) => {
	const newPosition = {
		lat: position.coords.latitude,
		lng: position.coords.longitude,
	}
	mapStore.setUserLocation(newPosition)

	if (!currentLocationMarker) {
		const { AdvancedMarkerElement, PinElement } = (await google.maps.importLibrary(
			'marker',
		)) as google.maps.MarkerLibrary
		const pin =
			customPin.value
			|| new PinElement({
				scale: 0.8,
				glyph: 'U',
				glyphColor: 'black',
				background: 'yellow',
			}).element
		currentLocationMarker = new AdvancedMarkerElement({
			position: newPosition,
			map: toRaw(mapStore.map),
			title: 'Current Location',
			content: pin,
		})
	} else {
		currentLocationMarker.position = newPosition
	}
}

// A new map (the page redraws it when the colour scheme changes) gets the marker too.
watch(
	() => mapStore.map,
	() => {
		if (currentLocationMarker && mapStore.map) {
			currentLocationMarker.map = toRaw(mapStore.map)
		}
	},
)

onMounted(() => {
	if (!navigator.geolocation) {
		console.warn('Geolocation is not supported by this browser.')
		return
	}

	watchId = navigator.geolocation.watchPosition(
		async (position) => {
			await updateLocationMarker(position)
		},
		(error) => {
			console.error('Error watching position:', error.message)
		},
		{ enableHighAccuracy: true },
	)

	// The map centres on you once, when your location first arrives.
	const stopWatching = watch(
		() => mapStore.userLocation,
		() => {
			if (mapStore.userLocation) mapStore.map?.setCenter(mapStore.userLocation)
			stopWatching()
		},
	)
})

onBeforeUnmount(() => {
	if (watchId !== null) {
		navigator.geolocation.clearWatch(watchId)
	}
	if (currentLocationMarker) {
		currentLocationMarker.map = null
		currentLocationMarker.position = null
		currentLocationMarker = null
	}
})
</script>

<template>
	<div ref="customPin" class="custom-pin">
		<div class="circle" />
		<div class="pulsating-circle" />
	</div>
</template>

<style scoped>
@layer ui {
	.custom-pin {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		transform-origin: center;
	}

	.circle {
		width: 20px;
		height: 20px;
		background-color: rgb(var(--sf-primary));
		border-radius: 50%;
	}

	.pulsating-circle {
		width: 30px;
		height: 30px;
		background-color: rgba(var(--sf-primary) / var(--sf-alpha-3));
		border-radius: 50%;
		position: absolute;
		animation: pulsate 2s infinite ease-in-out;
		z-index: -1;
	}

	@keyframes pulsate {
		0% {
			transform: scale(1);
			opacity: 1;
		}
		50% {
			transform: scale(1.5);
			opacity: 0.5;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}
}
</style>
navigator.geolocation.watchPosition
