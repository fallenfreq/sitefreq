<template>
	<div class="sl-stack sf-gap-md">
		<div class="sl-cluster sl-align-y-end sf-gap-sm">
			<div class="picture-search sl-stack sf-gap-xs">
				<label :for="`${id}-search`">Search names and descriptions</label>
				<SfTextField :id="`${id}-search`" ref="field" v-model="typed" type="search" />
			</div>
			<div v-if="canFilter" role="group" aria-label="Show" class="sl-cluster sf-gap-xs">
				<SfChip :selected="!isUnused" :aria-pressed="!isUnused" @click="isUnused = false">
					All
				</SfChip>
				<SfChip :selected="isUnused" :aria-pressed="isUnused" @click="isUnused = true">
					Not used
				</SfChip>
			</div>
		</div>
		<SfStatusDisplay v-if="isPending" state="loading" />
		<SfStatusDisplay
			v-else-if="isLoadingError"
			state="error"
			message="Your pictures couldn't be loaded."
		/>
		<SfStatusDisplay v-else-if="!pictures.length" state="empty" :message="noneWords" />
		<template v-else>
			<ul class="sl-grid sf-gap-sm" style="--sl-min: 10rem" aria-label="Pictures">
				<li v-for="picture in pictures" :key="picture.pictureId" class="picture-item">
					<button
						type="button"
						class="picture-card sf sf-depth-1 sf-flush sf-on-hover sl-stack"
						:class="{ 'sf-on-targeted': picture.pictureId === picked }"
						:aria-pressed="picture.pictureId === picked"
						@click="emit('pick', picture)"
					>
						<img
							:src="uploadAddress(picture.pictureId)"
							:alt="picture.description"
							:width="picture.width"
							:height="picture.height"
							loading="lazy"
							class="sl-aspect-4-3 sl-object-cover"
						/>
						<span class="picture-card__name sf-text-sm">{{ picture.name }}</span>
					</button>
				</li>
			</ul>
			<div v-if="hasNextPage" class="sl-cluster sl-align-x-center">
				<SfButton :loudness="2" :loading="isFetchingNextPage" @click="fetchNextPage()">
					Show more
				</SfButton>
			</div>
		</template>
	</div>
</template>

<script setup lang="ts">
import SfChip from '#/components/SfChip.vue'
import SfButton from '#/components/ui/SfButton.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import SfTextField from '#/components/ui/SfTextField.vue'
import { usePictures, type Picture } from '#/services/pictures'
import { uploadAddress } from '@sitefreq/shared/uploads'
import { computed, ref, useId, useTemplateRef, watch } from 'vue'

// The site's uploaded pictures, to look through and pick one.
defineProps<{
	/** The one picked, by its ID. */
	picked?: string | undefined
	/** Offers only those nothing uses: no page, no entry of the site's data. */
	canFilter?: boolean
}>()
const emit = defineEmits<{ pick: [picture: Picture] }>()

const id = useId()
const typed = ref('')
const field = useTemplateRef('field')
defineExpose({ focusSearch: () => field.value?.focus() })
const isUnused = ref(false)

// Asked once the typing pauses.
const search = ref('')
let pause: ReturnType<typeof setTimeout> | undefined
watch(typed, (words) => {
	clearTimeout(pause)
	pause = setTimeout(() => (search.value = words), 250)
})

const { pictures, isPending, isLoadingError, hasNextPage, isFetchingNextPage, fetchNextPage } =
	usePictures(search, isUnused)

const noneWords = computed(() => {
	if (search.value.trim()) return 'No pictures match.'
	return isUnused.value ? 'Every picture is used.' : 'No pictures yet.'
})
</script>

<style scoped>
@layer ui {
	.picture-search {
		flex: 1 1 14rem;
	}
	/* A few don't stretch across the row. */
	.picture-item {
		max-inline-size: 16rem;
	}
	.picture-card {
		inline-size: 100%;
		overflow: clip;
	}
	.picture-card img {
		inline-size: 100%;
	}
	.picture-card__name {
		padding: 0.5rem 0.75rem;
		overflow: hidden;
		text-align: start;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
}
</style>
