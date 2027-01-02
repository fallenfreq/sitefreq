<template>
	<div class="sl-stack sf-gap-md">
		<img
			:src="uploadAddress(picture.pictureId)"
			:alt="picture.description"
			:width="picture.width"
			:height="picture.height"
			class="picture-details__picture sl-object-contain"
		/>
		<p class="sf-text-sm sf-loudness-1">
			{{ sizeInWords(picture.bytes) }}, {{ picture.width }} × {{ picture.height }}, added
			{{ picture.createdAt.toLocaleDateString(undefined, { dateStyle: 'long' }) }}
		</p>

		<form class="sl-stack sf-gap-xs" @submit.prevent="onDescribe">
			<label :for="`${id}-description`">Description, for people who can't see it</label>
			<SfTextField
				:id="`${id}-description`"
				v-model="description"
				type="text"
				maxlength="1000"
			/>
			<p class="sf-text-sm sf-loudness-1">
				Offered the next time it's added to a page. Pages using it already keep theirs.
			</p>
			<div class="sl-cluster">
				<SfButton
					type="submit"
					:loudness="2"
					:loading="describe.isPending.value"
					:disabled="description.trim() === picture.description"
				>
					Save description
				</SfButton>
			</div>
		</form>

		<section class="sl-stack sf-gap-xs" aria-label="Where it's used">
			<SfStatusDisplay
				v-if="isLoadingError"
				state="error"
				message="Where it's used couldn't be loaded, so it can't be deleted."
			/>
			<p v-else-if="!uses" class="sf-loudness-1">Looking for where it's used…</p>
			<template v-else-if="uses.pages.length || uses.entries.length">
				<template v-if="uses.pages.length">
					<h2 class="sf-heading-3">
						Used on {{ uses.pages.length }}
						{{ uses.pages.length === 1 ? 'page' : 'pages' }}
					</h2>
					<ul class="sf">
						<li v-for="page in uses.pages" :key="page.pageId">
							<RouterLink class="sf" :to="editorPageLink(page.slug)">{{
								page.name
							}}</RouterLink>
						</li>
					</ul>
				</template>
				<p v-if="uses.entries.length">
					Used in the site's data:
					<template v-for="(entry, i) in uses.entries" :key="entry.id"
						>{{ i ? ', ' : ''
						}}<RouterLink class="sf" to="/admin/data">{{
							entry.label
						}}</RouterLink></template
					>
				</p>
				<p>To delete this picture, take it off there first.</p>
			</template>
			<template v-else>
				<p>
					Not used on any page or in the site's data. Changes nobody has saved yet don't
					show here.
				</p>
				<div class="sl-cluster">
					<SfButton
						:loudness="2"
						variant="danger"
						:loading="remove.isPending.value"
						@click="onDelete"
					>
						Delete
					</SfButton>
				</div>
			</template>
		</section>
	</div>
</template>

<script setup lang="ts">
import SfButton from '#/components/ui/SfButton.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import SfTextField from '#/components/ui/SfTextField.vue'
import { editorPageLink } from '#/router/pageLinks'
import {
	useDeletePicture,
	useDescribePicture,
	usePictureUses,
	type Picture,
} from '#/services/pictures'
import { showConfirm } from '#/services/promptModal'
import { sizeInWords } from '#/utils/sizeInWords'
import { uploadAddress } from '@sitefreq/shared/uploads'
import { ref, useId } from 'vue'
import { RouterLink } from 'vue-router'

// One uploaded picture: what it is, its description, the pages and the site's data using it, and deleting
// it. Each picture gets its own (keyed by its ID).
const props = defineProps<{ picture: Picture }>()
const emit = defineEmits<{ deleted: []; described: [description: string] }>()

const id = useId()
const { data: uses, isLoadingError } = usePictureUses(() => props.picture.pictureId)
const remove = useDeletePicture()
const describe = useDescribePicture()

const description = ref(props.picture.description)
const onDescribe = () => {
	const words = description.value.trim()
	describe.mutate(
		{ pictureId: props.picture.pictureId, description: words },
		{ onSuccess: () => emit('described', words) },
	)
}

async function onDelete() {
	const isSure = await showConfirm(
		`Delete "${props.picture.name}" for good? It goes from your storage and can't be brought back. Someone who has seen it may still see it for up to a year.`,
		{ okText: 'Delete for good' },
	)
	if (isSure) remove.mutate(props.picture.pictureId, { onSuccess: () => emit('deleted') })
}
</script>

<style scoped>
@layer ui {
	.picture-details__picture {
		inline-size: 100%;
		max-block-size: 20rem;
	}
}
</style>
