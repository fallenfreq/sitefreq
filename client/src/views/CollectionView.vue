<template>
	<SfStatusDisplay v-if="tagPending" state="loading" />
	<SfStatusDisplay
		v-else-if="tagLoadFailed"
		state="error"
		message="This collection couldn't be loaded."
	/>
	<SfStatusDisplay
		v-else-if="!tag || (!tag.published && !isAdmin)"
		state="error"
		message="This collection does not exist."
	/>
	<SfPageShell v-else :title="tag.name">
		<template v-if="isAdmin" #actions>
			<div class="sl-cluster sf-gap-xs">
				<RouterLink
					class="sf sf-button sf-loudness-2 sf-on-hover sf-size-xs"
					:to="{ name: 'editor', query: autoTagQuery }"
				>
					New page
				</RouterLink>
				<RouterLink
					class="sf sf-button sf-loudness-2 sf-on-hover sf-size-xs"
					:to="{ name: 'admin-pages' }"
				>
					Manage
				</RouterLink>
			</div>
		</template>
		<p v-if="!tag.published" class="sf-text-sm sf-loudness-1">
			Not published — only admins can see this collection
		</p>
		<CollectionGrid
			:items="gridItems"
			:placeholder-title="
				pagesPending
					? 'Loading...'
					: pagesLoadFailed
						? 'Couldn\'t be loaded'
						: 'Coming Soon!'
			"
			@open="(item) => open(item['slug'] as string)"
		/>
		<StackableSheet
			:open="openSlug !== null"
			:label="openPage?.name || shownSlug || undefined"
			mobile-height="85%"
			desktop-width="50%"
			@close="close"
		>
			<SfStatusDisplay v-if="openNotFound" state="error" message="Page not found." />
			<SfStatusDisplay
				v-else-if="openLoadFailed"
				state="error"
				message="This page couldn't be loaded."
			/>
			<SfStatusDisplay v-else-if="!openPage" state="loading" />
			<PageContent v-else :page="openPage" />
		</StackableSheet>
	</SfPageShell>
</template>

<script setup lang="ts">
import CollectionGrid from '#/components/CollectionGrid.vue'
import StackableSheet from '#/components/layout/StackableSheet.vue'
import PageContent from '#/components/PageContent.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { useIsAdmin } from '#/composables/useIsAdmin'
import { useOpenItem } from '#/composables/useOpenItem'
import { usePage } from '#/composables/usePage'
import { usePublicPageHead } from '#/composables/usePublicPageHead'
import { usePagesByCollection } from '#/services/pages'
import { trpc } from '#/trpc'
import type { GridItem } from '#/utils/collectionPlaceholders'
import { paramString } from '#/utils/router'
import { publicPageReads, type PublicPageReadOutputs } from '@sitefreq/api/publicPageReads'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const collectionSlug = computed(() => paramString(route.params['collectionSlug']))
const isAdmin = useIsAdmin()

const {
	data: tag,
	isPending: tagPending,
	isLoadingError: tagLoadFailed,
} = useQuery({
	queryKey: computed(() => publicPageReads.collection.queryKey({ slug: collectionSlug.value })),
	queryFn: (): Promise<PublicPageReadOutputs['collection']> =>
		trpc.publicTags.getBySlug.query({ slug: collectionSlug.value }),
})

const {
	data: pages,
	isPending: pagesPending,
	isLoadingError: pagesLoadFailed,
} = usePagesByCollection(collectionSlug)

const gridItems = computed<GridItem[]>(() =>
	(pages.value ?? []).map((p) => ({
		imageUrl: p.imageUrl ?? '',
		title: p.name || p.slug,
		slug: p.slug,
		to: { name: 'page-preview', params: { slug: p.slug } },
	})),
)

// Trial: this collection opens its pages in a sheet. Without @open, cards go to the page.
const { openSlug, open, close } = useOpenItem()
// The sheet keeps showing the last page while it slides away.
const shownSlug = ref<string | null>(null)
watch(
	openSlug,
	(slug) => {
		if (slug) shownSlug.value = slug
	},
	{ immediate: true },
)
const { page: openPage, notFound: openNotFound, loadFailed: openLoadFailed } = usePage(shownSlug)

usePublicPageHead(() => ({
	route: 'collection',
	collection: tag.value ?? null,
	collectionPages: pages.value,
	open: openSlug.value,
}))

const autoTagQuery = computed(() => (tag.value ? { autoTag: tag.value.tagId } : {}))
</script>
