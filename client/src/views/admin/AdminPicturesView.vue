<template>
	<SfPageShell title="Pictures">
		<template #actions>
			<SfButton :loudness="3" variant="primary" :loading="isAdding" @click="picker?.click()">
				Add pictures
			</SfButton>
			<!-- The browser's own file picker, which the button opens. -->
			<input
				ref="picker"
				type="file"
				accept="image/*"
				multiple
				aria-label="Pictures"
				hidden
				@change="add([...(picker?.files ?? [])])"
			/>
		</template>
		<p v-if="space" class="sf-text-sm sf-loudness-1">
			{{ space.pictures }} {{ space.pictures === 1 ? 'picture' : 'pictures' }},
			{{ sizeInWords(space.bytes) }}. They're kept in your own Cloudflare account, whose free
			plan has 1 GB for them.
		</p>
		<div v-if="isAdding" class="sf-depth-1 sl-stack sf-gap-xs">
			<p role="status">Adding {{ adding.at }} of {{ adding.of }}…</p>
			<SfProgressBar label="Adding the pictures" :value="progress" />
		</div>
		<div v-if="refused.length" class="sf-depth-1 sf-is-error sl-stack sf-gap-xs" role="alert">
			<p v-for="(words, at) in refused" :key="at">{{ words }}</p>
			<div class="sl-cluster">
				<SfButton :loudness="1" @click="refused = []">Close</SfButton>
			</div>
		</div>

		<PictureGrid
			ref="grid"
			can-filter
			:picked="isOpen ? picked?.pictureId : undefined"
			@pick="onPick"
		/>

		<StackableSheet
			mobile-height="85%"
			desktop-width="min(28rem, 50%)"
			:open="isOpen"
			:label="picked?.name"
			@close="isOpen = false"
		>
			<PictureDetails
				v-if="picked"
				:key="picked.pictureId"
				:picture="picked"
				@deleted="onDeleted"
				@described="onDescribed"
			/>
		</StackableSheet>
	</SfPageShell>
</template>

<script setup lang="ts">
import StackableSheet from '#/components/layout/StackableSheet.vue'
import PictureDetails from '#/components/pictures/PictureDetails.vue'
import PictureGrid from '#/components/pictures/PictureGrid.vue'
import SfButton from '#/components/ui/SfButton.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfProgressBar from '#/components/ui/SfProgressBar.vue'
import { takeFilesDropped } from '#/pictures/filesDropped'
import { PictureRefused, shrinkPicture } from '#/pictures/shrink'
import { sendPicture } from '#/pictures/upload'
import { errorMessage } from '#/services/errors'
import { picturesKey, useSpaceUsed, type Picture } from '#/services/pictures'
import { showConfirm } from '#/services/promptModal'
import { sizeInWords } from '#/utils/sizeInWords'
import { useQueryClient } from '@tanstack/vue-query'
import { computed, onBeforeUnmount, reactive, ref, useTemplateRef } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'

const queryClient = useQueryClient()
const { data: space } = useSpaceUsed()
const picker = useTemplateRef<HTMLInputElement>('picker')

// The one looked at stays while its sheet slides away.
const picked = ref<Picture | null>(null)
const isOpen = ref(false)
const onPick = (picture: Picture) => {
	picked.value = picture
	isOpen.value = true
}
const onDescribed = (description: string) => {
	if (picked.value) picked.value = { ...picked.value, description }
}

const isAdding = ref(false)
const adding = reactive({ at: 0, of: 0, sent: 0 })
const progress = computed(() => ((adding.at - 1 + adding.sent) / adding.of) * 100)
const refused = ref<string[]>([])
const left = new AbortController()
onBeforeUnmount(() => left.abort())

// Dropped anywhere on the page.
const stopTaking = takeFilesDropped((files) => void add(files))
onBeforeUnmount(stopTaking)

// Leaving stops the ones not added yet, so it asks.
onBeforeRouteLeave(
	() =>
		!isAdding.value
		|| showConfirm("Leave before all the pictures are added? The rest won't be.", {
			okText: 'Leave',
		}),
)
window.addEventListener(
	'beforeunload',
	(event) => {
		if (isAdding.value) event.preventDefault()
	},
	{ signal: left.signal },
)

// Its card is gone, and the keys with it: they go back to looking for pictures.
const grid = useTemplateRef<InstanceType<typeof PictureGrid>>('grid')
const onDeleted = () => {
	isOpen.value = false
	grid.value?.focusSearch()
}

// More added while some are on their way join the end.
const waiting: File[] = []

// One after another, so each is seen to arrive; one that can't be added doesn't stop the rest.
async function add(files: readonly File[]) {
	if (picker.value) picker.value.value = ''
	if (files.length === 0) return
	waiting.push(...files)
	if (isAdding.value) {
		adding.of += files.length
		return
	}
	refused.value = []
	Object.assign(adding, { at: 0, of: files.length, sent: 0 })
	isAdding.value = true
	const { signal } = left
	for (let file = waiting.shift(); file; file = waiting.shift()) {
		adding.at++
		adding.sent = 0
		try {
			const shrunk = await shrinkPicture(file, signal)
			await sendPicture(shrunk, {
				name: file.name || 'picture',
				signal,
				onSent: (sent) => (adding.sent = sent),
			})
			void queryClient.invalidateQueries({ queryKey: picturesKey })
		} catch (error) {
			if (signal.aborted) return
			if (error instanceof PictureRefused) refused.value.push(error.message)
			else {
				console.error(error)
				refused.value.push(`${file.name}: ${errorMessage(error)}`)
			}
		}
	}
	isAdding.value = false
}
</script>
