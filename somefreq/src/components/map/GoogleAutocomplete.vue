<script setup lang="ts">
import { SfButton, SfPopover } from '@sitefreq/client'
import { onMounted, ref, useId, watch } from 'vue'
import { useMapStore } from '../../stores/mapStore'
const root = ref<HTMLElement | null>(null)
const field = ref<HTMLInputElement | null>(null)
const props = defineProps<{ map: google.maps.Map }>()

const mapStore = useMapStore()

defineExpose({
	root,
})

const input = ref('')
const results = ref<{ text: string; place: google.maps.places.Place }[]>([])
const showDropdown = ref(false)
// The suggestions are placed against the field by a name of its own, so two place searches on a
// page don't share one.
const anchor = { name: `--place-search-${useId()}`, element: () => field.value }
// A map drawn again (dark mode) takes the search into its controls, and moving a shown box hides
// it without a word: the suggestions close with it, so the next ones open it again.
watch(
	() => props.map,
	() => {
		showDropdown.value = false
	},
)

const request: google.maps.places.AutocompleteRequest = {
	input: '',
	locationBias: {
		center: props.map.getCenter() || mapStore.userLocation || mapStore.defaultCenter,
		radius: 500.0,
	},
	includedPrimaryTypes: ['(regions)'],
}

async function makeAcRequest() {
	if (!input.value.trim()) {
		results.value = []
		showDropdown.value = false
		return
	}

	request.input = input.value

	try {
		const { AutocompleteSuggestion } = await google.maps.importLibrary('places')
		const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions(request)

		results.value = suggestions.map((suggestion) => ({
			text: suggestion.placePrediction!.text.toString(),
			place: suggestion.placePrediction!.toPlace(),
		}))

		showDropdown.value = results.value.length > 0
	} catch (error) {
		console.error('Error fetching autocomplete suggestions:', error)
		results.value = []
		showDropdown.value = false
	}
}

async function onPlaceSelected(place: google.maps.places.Place) {
	try {
		await place.fetchFields({
			fields: ['location'],
		})

		const location = place.location as google.maps.LatLng
		props.map.setCenter({ lat: location.lat(), lng: location.lng() })

		input.value = ''
		results.value = []
		showDropdown.value = false
		const locationBias = request.locationBias as google.maps.CircleLiteral
		locationBias.center = props.map.getCenter() || mapStore.defaultCenter
	} catch (error) {
		console.error('Error selecting place:', error)
	}
}

// The places library's classes are there once Google has loaded it, which the map's own drawing
// doesn't wait for: each use asks for it.
async function refreshToken() {
	const { AutocompleteSessionToken } = await google.maps.importLibrary('places')
	request.sessionToken = new AutocompleteSessionToken()
}

onMounted(refreshToken)
</script>

<template>
	<div ref="root" class="place-search">
		<input
			ref="field"
			v-model="input"
			type="search"
			placeholder="Go to a place..."
			aria-label="Go to a place"
			class="sf sf-field"
			:style="`anchor-name: ${anchor.name}`"
			@input="makeAcRequest"
		/>
		<!-- Under the field, over the map and its other controls, as the editor's slash menu is. -->
		<SfPopover v-model:open="showDropdown" :anchor="anchor" class="place-search__results">
			<ul class="sl-stack sf-gap-none">
				<li v-for="(result, index) in results" :key="index">
					<SfButton
						class="place-search__result sf-is-contained"
						@click="onPlaceSelected(result.place)"
					>
						{{ result.text }}
					</SfButton>
				</li>
			</ul>
		</SfPopover>
	</div>
</template>

<style>
@layer ui {
	/* At least as wide as the field, where the browser places it by anchor (Safari before 26 has
	   no anchor-size(): there it's as wide as its suggestions). Not scoped: the class goes to
	   SfPopover's box, which isn't its root. */
	.place-search__results {
		min-inline-size: anchor-size(inline);
	}
}
</style>

<style scoped>
@layer ui {
	.place-search > input {
		width: 100%;
	}

	/* Full-width rows: the list stretches them; text starts at the left, and wraps where the box
	   is as wide as the screen. */
	.place-search__result {
		justify-content: start;
		white-space: normal;
		text-align: start;
	}
}
</style>
