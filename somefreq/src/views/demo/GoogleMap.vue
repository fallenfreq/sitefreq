<script lang="ts" setup>
/// <reference types="google.maps" />
import { Loader, type LoaderOptions } from '@googlemaps/js-api-loader'
import {
	notify,
	SfButton,
	SfChip,
	SfIconButton,
	showConfirm,
	showPrompt,
	StackableSheet,
	useDarkModeStore,
} from '@sitefreq/client'
import { useMutation } from '@tanstack/vue-query'
import { TRPCClientError } from '@trpc/client'
import { storeToRefs } from 'pinia'
import { nextTick, onMounted, ref, useCssModule, watch } from 'vue'
import AddMarkerSwitch, { type MapMarkerItem } from '../../components/map/AddMarkerSwitch.vue'
import GoogleAutocomplete from '../../components/map/GoogleAutocomplete.vue'
import CurrentLocationMarker from '../../components/map/currentLocation.vue'
import { useMapStore } from '../../stores/mapStore'
import { useMarkerSheetStore } from '../../stores/markerSheetStore'
import { useMarkerStore } from '../../stores/markerStore'
import { trpc } from '../../trpc'

const markerStore = useMarkerStore()

const clearFilter = (tag?: string) => {
	if (tag) {
		markerStore.selectedTags = markerStore.selectedTags.filter(
			(selectedTag) => selectedTag !== tag,
		)
	} else {
		markerStore.selectedTags = []
	}
}

const mapStore = useMapStore()
const darkModeStore = useDarkModeStore()

const sheetStore = useMarkerSheetStore()
const { isSheetOpen, sheetContent } = storeToRefs(sheetStore)
const { closeSheet } = sheetStore

const mapsControlsStyle = useCssModule('mapsControls')
// Controls placed on the map sit inside Google's box, which sets its own small font;
// these put the page's font and text size back.
const mapControlClasses = [mapsControlsStyle['spacing']!, 'sf-font-1', 'sf-text-base']

const isTagSelected = (tag: string) => markerStore.selectedTags.includes(tag)

const mapContainer = ref<HTMLDivElement | null>(null)

const googleAutocomplete = ref<typeof GoogleAutocomplete | null>(null)
const addMarkerSwitch = ref<typeof AddMarkerSwitch | null>(null)

// The map can't show, said the same way whatever the cause: its key isn't set (in the server's
// words), Google refused it, or Google Maps couldn't load. The map and its controls go.
const showMapCantShow = (why: string) => {
	mapStore.setMap(null)
	notify({ message: why, variant: 'danger' })
}
const refusedByGoogleMessage = "The map isn't set up: Google Maps refused its key."

const renderMap = async (loader: Loader) => {
	if (!mapContainer.value) {
		console.error('Map container ref not found')
		throw new Error('Map container ref not found')
	}

	let mapsLibrary: google.maps.MapsLibrary
	try {
		mapsLibrary = await loader.importLibrary('maps')
	} catch (error) {
		// Its script didn't load (the network, a blocker): a refresh tries again.
		console.error(error)
		return showMapCantShow("The map couldn't load Google Maps. Refresh to try again.")
	}
	const { Map } = mapsLibrary

	// https://developers.google.com/maps/documentation/javascript/reference/control
	const mapControls = {
		mapTypeControl: true,
		mapTypeControlOptions: {
			style: google.maps.MapTypeControlStyle.HORIZONTAL_BAR,
			position: google.maps.ControlPosition.INLINE_END_BLOCK_END,
		},
		zoomControl: true,
		zoomControlOptions: {
			position: google.maps.ControlPosition.LEFT_CENTER,
		},
		scaleControl: true,
		streetViewControl: true,
		streetViewControlOptions: {
			position: google.maps.ControlPosition.LEFT_CENTER,
		},
		fullscreenControl: true,
		fullscreenControlOptions: {
			position: google.maps.ControlPosition.BLOCK_START_INLINE_END,
		},
	}

	const { ColorScheme } = await google.maps.importLibrary('core')
	const mapOptions: google.maps.MapOptions = {
		center: mapStore.map?.getCenter() || mapStore.defaultCenter,
		zoom: mapStore.map?.getZoom() || 11,
		mapId: 'DEMO_MAP_ID',
		colorScheme: darkModeStore.isDarkMode ? ColorScheme.DARK : ColorScheme.LIGHT,
		...mapControls,
	}
	mapStore.setMap(new Map(mapContainer.value, mapOptions))
}

// None until the server has given the key.
let loader: Loader | null = null

onMounted(async () => {
	if (mapStore.refusedByGoogle) return showMapCantShow(refusedByGoogleMessage)
	// Google calls it when it refuses the key, after drawing its own notice in the map (its docs,
	// "Error messages").
	window.gm_authFailure = () => {
		mapStore.refusedByGoogle = true
		showMapCantShow(refusedByGoogleMessage)
	}

	let apiKey: string
	try {
		apiKey = await trpc.somefreq.keys.googleMapsApiKey.query()
	} catch (error) {
		// The server's refusal when the key isn't set (server/calls.ts); anything else is the app's.
		if (error instanceof TRPCClientError && error.data?.code === 'PRECONDITION_FAILED')
			return showMapCantShow(error.message)
		throw error
	}
	const loaderOptions: LoaderOptions = {
		apiKey,
		version: 'weekly',
		libraries: ['places', 'marker'],
	}
	loader = new Loader(loaderOptions)
	await renderMap(loader)
})

watch(isSheetOpen, (open) => {
	if (!open) deleteMode.value = false
})
// Redrawn in the new colour scheme, once there's a key and Google hasn't refused it.
watch(
	() => darkModeStore.isDarkMode,
	() => {
		if (loader && !mapStore.refusedByGoogle) void renderMap(loader)
	},
)
watch(
	() => mapStore.map,
	async () => {
		await nextTick()
		if (!mapStore.map || !googleAutocomplete.value || !addMarkerSwitch.value) return

		const autocompleteEl = googleAutocomplete.value['root']
		autocompleteEl.classList.add(...mapControlClasses)
		mapStore.map.controls[google.maps.ControlPosition.TOP_LEFT]?.push(autocompleteEl)

		const addMarkerSwitchEl = addMarkerSwitch.value['root']
		addMarkerSwitchEl.classList.add(...mapControlClasses)
		mapStore.map.controls[google.maps.ControlPosition.TOP_LEFT]?.push(addMarkerSwitchEl)

		notify({
			duration: 10000,
			variant: 'info',
			message: 'Click the plus button "+" at the top to enter "add marker mode"',
		})
	},
)

// The map's writes: each changes the marker once the server has saved it; one the server refuses
// says why (config/queryClient.ts).
const markerDeletion = useMutation({
	mutationFn: (marker: MapMarkerItem) =>
		trpc.somefreq.mapMarker.delete.mutate(marker.mapMarkersId),
	onSuccess: (_, marker) => {
		marker.markerInstance.position = null
		marker.markerInstance.map = null
		markerStore.removeMarker(marker.mapMarkersId)
		closeSheet()
	},
})
const tagDeletion = useMutation({
	mutationFn: ({ marker, tag }: { marker: MapMarkerItem; tag: string }) =>
		trpc.somefreq.mapMarker.deleteTagFromMarker.mutate({ markerId: marker.mapMarkersId, tag }),
	onSuccess: (_, { marker, tag }) => {
		marker.tags = marker.tags.filter((t) => t !== tag)
	},
})
// The server splits the list and answers with the tags as it saved them.
const tagAddition = useMutation({
	mutationFn: ({ marker, tags }: { marker: MapMarkerItem; tags: string }) =>
		trpc.somefreq.mapMarker.addTagsToMarker.mutate({ markerId: marker.mapMarkersId, tags }),
	onSuccess: (addedTags, { marker }) => {
		marker.tags.push(...addedTags)
	},
})
const titleChange = useMutation({
	mutationFn: ({ marker, title }: { marker: MapMarkerItem; title: string }) =>
		trpc.somefreq.mapMarker.update.mutate({ markerId: marker.mapMarkersId, title }),
	onSuccess: ({ updatedFields }, { marker, title }) => {
		// As the server saved it (trimmed).
		marker.title = updatedFields.title ?? title
		notify({ variant: 'success', message: 'Title updated successfully!' })
	},
})

const deleteMarker = async (markerContent: MapMarkerItem) => {
	const ok = await showConfirm(`Delete the marker "${markerContent.title}"?`, {
		okText: 'Delete',
	})
	if (ok) markerDeletion.mutate(markerContent)
}
const directionsUrl = (lat: number, lng: number) => `https://maps.google.com/?q=${lat},${lng}`

// While on, pressing a tag in the sheet deletes it from the marker instead of filtering.
const deleteMode = ref(false)

const toggleDeleteMode = () => {
	deleteMode.value = !deleteMode.value
	if (deleteMode.value)
		notify({
			duration: 10000,
			variant: 'info',
			message:
				'Pressing a tag now deletes it. Press Delete tags again or close the marker to cancel.',
		})
}

const onMarkerTagClick = (tag: string) => {
	if (deleteMode.value) {
		if (sheetContent.value?.id === 'mapMarker')
			tagDeletion.mutate({ marker: sheetContent.value.content, tag })
		deleteMode.value = false
	} else {
		onTagClick(tag)
	}
}

const openAddTagPrompt = async () => {
	const newTags = await showPrompt('Enter new tags separated by commas:')
	if (!newTags) return

	if (!sheetContent.value || sheetContent.value.id !== 'mapMarker') return
	tagAddition.mutate({ marker: sheetContent.value.content, tags: newTags })
}

const onTagClick = (tag: string) => {
	return markerStore.selectedTags.includes(tag)
		? clearFilter(tag)
		: [tag, ...markerStore.selectedTags].length === markerStore.allTags.length
			? clearFilter() // Selecting the last tag clears the filter: all markers again.
			: markerStore.selectedTags.push(tag)
}

const openTitleEditPrompt = async (markerContent: MapMarkerItem) => {
	const newTitle = await showPrompt('Enter the new title:')
	if (newTitle === null || newTitle.trim() === '') {
		return
	}
	titleChange.mutate({ marker: markerContent, title: newTitle })
}
</script>

<template>
	<section class="map-intro sl-inset sf-gap-sm">
		<div class="sl-cluster sl-align-y-center">
			<h3 class="map-intro__title sf-heading-2">
				{{
					markerStore.selectedTags.length
						? `"${markerStore.selectedTags.join(', ')}" markers are being displayed`
						: 'All markers are displayed'
				}}
			</h3>
			<SfButton
				size="xs"
				:loudness="2"
				:disabled="!markerStore.selectedTags.length"
				@click="() => clearFilter()"
			>
				All markers
			</SfButton>
		</div>

		<hr class="sf" />
		<div v-if="markerStore.allTags.length" class="sl-cluster sf-gap-xs">
			<SfChip
				v-for="tag in markerStore.allTags"
				:key="tag"
				size="xs"
				:pressed="isTagSelected(tag)"
				@click="onTagClick(tag)"
			>
				{{ tag }}
			</SfChip>
		</div>
	</section>

	<StackableSheet
		:open="isSheetOpen"
		mobile-height="50%"
		desktop-width="65%"
		label="Marker details"
		@close="closeSheet"
	>
		<div v-if="sheetContent?.id === 'mapMarker'" class="sl-stack sf-gap-md">
			<div class="sl-cluster sl-align-y-center sf-gap-xs">
				<h3 class="sf-heading-2">{{ sheetContent.content.title }}</h3>
				<SfIconButton
					icon="edit"
					tooltip="Edit title"
					class="sf-is-contained"
					:loudness="1"
					@click="
						sheetContent?.id === 'mapMarker'
						&& openTitleEditPrompt(sheetContent.content)
					"
				/>
			</div>

			<dl class="sl-split sl-align-y-start sf-gap-2xs">
				<div class="sl-row">
					<dt>Marker ID</dt>
					<dd>{{ sheetContent.content.mapMarkersId }}</dd>
				</div>
				<div class="sl-row">
					<dt>Latitude</dt>
					<dd>{{ sheetContent.content.lat }}</dd>
				</div>
				<div class="sl-row">
					<dt>Longitude</dt>
					<dd>{{ sheetContent.content.lng }}</dd>
				</div>
			</dl>

			<div class="sl-stack sf-gap-xs">
				<h4 id="marker-tags-heading" class="sf-heading-3">Tags</h4>
				<div
					class="sl-cluster sl-align-y-center sf-gap-xs"
					role="group"
					aria-labelledby="marker-tags-heading"
				>
					<SfChip
						v-for="tag in sheetContent.content.tags"
						:key="tag"
						size="xs"
						:class="deleteMode && 'sf-variant-danger'"
						:pressed="deleteMode ? undefined : isTagSelected(tag)"
						:aria-label="deleteMode ? `Delete tag ${tag}` : undefined"
						@click="onMarkerTagClick(tag)"
					>
						{{ tag }}
					</SfChip>
					<SfIconButton
						icon="plus"
						tooltip="Add tags"
						class="sf-is-contained"
						:loudness="1"
						@click="openAddTagPrompt"
					/>
					<SfIconButton
						v-if="sheetContent.content.tags.length"
						icon="trash"
						tooltip="Delete tags"
						class="sf-is-contained"
						:loudness="1"
						:variant="deleteMode ? 'danger' : undefined"
						:pressed="deleteMode"
						@click="toggleDeleteMode"
					/>
				</div>
			</div>

			<div class="sl-cluster sf-gap-xs">
				<a
					class="sf sf-button sf-loudness-3 sf-variant-primary sf-on-hover"
					:href="directionsUrl(sheetContent.content.lat, sheetContent.content.lng)"
					target="_blank"
					rel="noopener"
				>
					Directions
				</a>
				<SfButton
					:loudness="2"
					:disabled="!markerStore.selectedTags.length"
					@click="clearFilter()"
				>
					All markers
				</SfButton>
				<SfButton
					:loudness="2"
					variant="danger"
					@click="sheetContent?.id === 'mapMarker' && deleteMarker(sheetContent.content)"
				>
					Delete marker
				</SfButton>
			</div>
		</div>
	</StackableSheet>

	<div id="map" ref="mapContainer" />
	<!-- The map's controls and the location pin wait here, hidden, until the map takes them in. -->
	<div style="display: none">
		<GoogleAutocomplete v-if="mapStore.map" ref="googleAutocomplete" :map="mapStore.map" />
		<AddMarkerSwitch v-if="mapStore.map" ref="addMarkerSwitch" />
		<CurrentLocationMarker v-if="mapStore.map" />
	</div>
</template>

<style module="mapsControls">
/* Room between the map's edge and the controls placed on it. */
.spacing {
	margin: var(--sf-spacing-xs) 0 0 var(--sf-spacing-xs);
}
</style>

<style scoped>
@layer ui {
	/* Room between the intro and the map; the room above is the page's (App.vue). */
	.map-intro {
		padding-block-end: var(--sf-spacing-md);
	}

	/* The title takes the row; the button sits at the end. */
	.map-intro__title {
		flex: 1 1 auto;
	}

	#map {
		height: 100vh;
	}
}
</style>
