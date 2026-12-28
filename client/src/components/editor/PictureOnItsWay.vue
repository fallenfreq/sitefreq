<template>
	<!-- Where a picture on its way will go. Drawn beside the page's blocks, never saved
	     (pictureUploads.ts). -->
	<div
		role="group"
		aria-label="Picture on its way"
		contenteditable="false"
		class="picture-on-its-way sf-depth-1 sf-boundary sl-stack sf-gap-xs"
		:class="{ 'sf-is-error': place.step === 'failed' }"
	>
		<img
			v-if="place.preview"
			:src="place.preview"
			alt=""
			class="picture-on-its-way__preview sl-object-contain"
		/>
		<template v-if="place.step === 'failed'">
			<p role="alert">{{ place.problem }}</p>
			<div class="sl-cluster sf-gap-xs">
				<SfButton
					v-if="place.canRetry"
					:loudness="3"
					variant="primary"
					@click="emit('retry')"
				>
					Try again
				</SfButton>
				<SfButton :loudness="2" @click="emit('remove')">Remove</SfButton>
			</div>
		</template>
		<template v-else>
			<div class="sl-cluster sf-gap-xs">
				<p role="status">
					{{ place.step === 'shrinking' ? 'Getting the picture ready…' : 'Uploading…' }}
				</p>
				<SfButton :loudness="1" @click="emit('remove')">Cancel</SfButton>
			</div>
			<SfProgressBar label="Uploading the picture" :value="place.sent * 100" />
		</template>
	</div>
</template>

<script setup lang="ts">
import SfButton from '#/components/ui/SfButton.vue'
import SfProgressBar from '#/components/ui/SfProgressBar.vue'
import type { PicturePlace } from '#/editor/extensions/pictureUploads'

defineProps<{ place: PicturePlace }>()
const emit = defineEmits<{ retry: []; remove: [] }>()
</script>

<style scoped>
@layer ui {
	.picture-on-its-way {
		margin-block: 1rem;
	}
	.picture-on-its-way__preview {
		inline-size: 100%;
		max-block-size: 20rem;
	}
}
</style>
