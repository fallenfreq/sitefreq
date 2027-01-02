<template>
	<div
		ref="field"
		v-bind="control"
		role="group"
		class="picture-field sl-stack sf-gap-sm"
		:class="{ 'sf-on-targeted': isOver }"
		@dragover.prevent="isOver = true"
		@dragleave="isOver = false"
		@drop.prevent="onDrop"
		@paste="onPaste"
	>
		<img
			v-if="address"
			:src="address"
			alt="The picture chosen"
			class="picture-field__picture"
		/>
		<p v-else class="sf-loudness-1">No picture</p>
		<div class="sl-cluster sf-gap-xs">
			<SfButton :loudness="2" :loading="isSending" @click="picker?.click()">
				{{ isSending ? 'Sending…' : 'Choose a picture' }}
			</SfButton>
			<SfButton :loudness="2" :disabled="isSending" @click="isLooking = true">
				Your pictures
			</SfButton>
			<SfButton v-if="address" :disabled="isSending" @click="onRemove">Remove</SfButton>
		</div>
		<p v-if="refused" class="sf-text-sm sf-variant-danger" role="alert">{{ refused }}</p>
		<!-- The browser's own file picker, which the button opens. -->
		<input
			ref="picker"
			type="file"
			accept="image/*"
			aria-label="Picture"
			hidden
			@change="choose([...(picker?.files ?? [])])"
		/>
	</div>
	<StackableSheet
		mobile-height="85%"
		desktop-width="min(40rem, 60%)"
		:open="isLooking"
		label="Your pictures"
		@close="isLooking = false"
	>
		<PictureGrid v-if="isLooking" :picked="pickedId" @pick="onPick" />
	</StackableSheet>
</template>

<script setup lang="ts">
import type { ControlAttributes } from '#/components/input/controlAttributes'
import StackableSheet from '#/components/layout/StackableSheet.vue'
import PictureGrid from '#/components/pictures/PictureGrid.vue'
import SfButton from '#/components/ui/SfButton.vue'
import { filesIn, takeFilesDropped } from '#/pictures/filesDropped'
import { addPictureFile, whyNotAdded } from '#/pictures/upload'
import { picturesKey, type Picture } from '#/services/pictures'
import { uploadAddress, uploadsIn } from '@sitefreq/shared/uploads'
import { useQueryClient } from '@tanstack/vue-query'
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'

// A picture of the site's own, by its address ('' for none): one added from the device, as the editor adds
// them, or one picked from those uploaded. What holds it saves it.
defineProps<{ control: ControlAttributes }>()
const address = defineModel<string>({ required: true })

const queryClient = useQueryClient()
const picker = useTemplateRef<HTMLInputElement>('picker')
const isOver = ref(false)
const isLooking = ref(false)
const isSending = ref(false)
const refused = ref<string | null>(null)
const left = new AbortController()
onBeforeUnmount(() => left.abort())
// A file let go beside it doesn't open in place of the page.
onBeforeUnmount(takeFilesDropped())

// Its button goes, so the keys go to the first, which chooses another.
const field = useTemplateRef<HTMLElement>('field')
const onRemove = () => {
	address.value = ''
	refused.value = null
	field.value?.querySelector('button')?.focus()
}

const pickedId = computed(() => uploadsIn(address.value)[0])
const onPick = (picture: Picture) => {
	isLooking.value = false
	refused.value = null
	address.value = uploadAddress(picture.pictureId)
}

// The first of those given; a picture is one file.
async function choose([file]: readonly File[]) {
	if (picker.value) picker.value.value = ''
	if (!file || isSending.value) return
	refused.value = null
	isSending.value = true
	const { signal } = left
	try {
		const sent = await addPictureFile(file, { signal })
		void queryClient.invalidateQueries({ queryKey: picturesKey })
		address.value = uploadAddress(sent.pictureId)
	} catch (error) {
		if (!signal.aborted) refused.value = whyNotAdded(error, file)
	} finally {
		isSending.value = false
	}
}
function onDrop(event: DragEvent) {
	isOver.value = false
	void choose(filesIn(event.dataTransfer))
}
function onPaste(event: ClipboardEvent) {
	const files = filesIn(event.clipboardData)
	if (files.length === 0) return
	event.preventDefault()
	void choose(files)
}
</script>

<style scoped>
@layer ui {
	/* Shown whole, as it is, however wide or tall. */
	.picture-field__picture {
		align-self: start;
		max-inline-size: 100%;
		max-block-size: 6rem;
		object-fit: contain;
	}
}
</style>
