<template>
	<SfPageShell title="Page frames">
		<template #actions>
			<SfIconButton
				icon="plus"
				tooltip="New page frame"
				@click="router.push({ name: 'editor', query: { frame: 'new' } })"
			/>
		</template>

		<p class="sf-loudness-1">
			What’s round each page: its nav, its footer, anything else. A page is shown in the
			default, or in the one chosen in its editor’s “⋮” menu.
		</p>

		<AdminList
			:loading="isPending"
			:load-failed="isLoadingError"
			:empty="!frames.length"
			empty-message="No page frames yet: every page is in Sitefreq’s own."
		>
			<template #header>
				<th class="sf">Name</th>
				<th class="sf">Slug</th>
				<th class="sf">Used by</th>
				<th class="sf">Published</th>
				<th class="sf sl-pin-right sf-boundary-left" />
			</template>
			<AdminListItem
				v-for="frame in frames"
				:key="frame.pageId"
				:name="frame.name"
				:slug="frame.slug"
				:published="frame.published"
				:address-problem="frame.addressTaken"
				@update:published="(v) => crud.onPublish(frame.pageId, v)"
			>
				<template #meta>
					<div class="sl-cluster sf-gap-2xs">
						<span
							v-if="frame.isDefaultFrame"
							class="sf-tag sf-single-line sf-size-2xs sf-loudness-2"
							>Default: all that chose none</span
						>
						<SfPopover v-if="frame.pages.length" class="sf-size-xs">
							<template #trigger="trigger">
								<SfButton
									v-bind="trigger"
									size="2xs"
									:loudness="1"
									class="sf-is-contained sf-single-line"
									:aria-label="`Pages using ${frame.name}`"
								>
									{{ frame.pages.length }}
									{{ frame.pages.length === 1 ? 'page' : 'pages' }}
								</SfButton>
							</template>
							<SfMenu>
								<li v-for="page in frame.pages" :key="page.pageId">
									<SfMenuItem
										:to="{ name: 'editor-page', params: { slug: page.slug } }"
										>{{ page.name || page.slug }}</SfMenuItem
									>
								</li>
							</SfMenu>
						</SfPopover>
						<span v-else-if="!frame.isDefaultFrame" class="sf-text-xs sf-loudness-1"
							>—</span
						>
					</div>
				</template>
				<template #actions>
					<li>
						<SfMenuItem :to="{ name: 'editor-page', params: { slug: frame.slug } }"
							>Edit</SfMenuItem
						>
					</li>
					<li>
						<SfMenuItem :to="{ name: 'page', params: { slug: frame.slug } }"
							>View</SfMenuItem
						>
					</li>
					<li>
						<SfMenuItem
							@click="setDefault.mutate(frame.isDefaultFrame ? null : frame.pageId)"
						>
							{{ frame.isDefaultFrame ? 'Stop using as default' : 'Use as default' }}
						</SfMenuItem>
					</li>
					<li>
						<SfMenuItem @click="crud.onRename(frame.pageId, frame.name || frame.slug)">
							Rename
						</SfMenuItem>
					</li>
					<li>
						<SfMenuItem @click="crud.onChangeSlug(frame.pageId, frame.slug)">
							Change slug
						</SfMenuItem>
					</li>
					<li>
						<SfMenuItem
							variant="danger"
							@click="crud.onDelete(frame.pageId, frame.name || frame.slug)"
						>
							Delete
						</SfMenuItem>
					</li>
				</template>
			</AdminListItem>
		</AdminList>
	</SfPageShell>
</template>

<script setup lang="ts">
import AdminList from '#/components/admin/AdminList.vue'
import AdminListItem from '#/components/admin/AdminListItem.vue'
import SfButton from '#/components/ui/SfButton.vue'
import SfIconButton from '#/components/ui/SfIconButton.vue'
import SfMenu from '#/components/ui/SfMenu.vue'
import SfMenuItem from '#/components/ui/SfMenuItem.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfPopover from '#/components/ui/SfPopover.vue'
import { useListItemActions } from '#/composables/useListItemActions'
import { useReloadingMutation } from '#/composables/useReloadingMutation'
import { rereadDefaultFrame } from '#/pageFrames/defaultFrame'
import { useAllPages } from '#/services/pages'
import { trpc } from '#/trpc'
import { useQueryClient } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRouter } from 'vue-router'

// The pages that are page frames (T-300), each with the pages that chose it.
const router = useRouter()
const queryClient = useQueryClient()
const { data, isPending, isLoadingError } = useAllPages()

const frames = computed(() => {
	const pages = data.value ?? []
	return pages
		.filter(({ isFrame }) => isFrame)
		.map((frame) => ({
			...frame,
			pages: pages.filter(({ frameId }) => frameId === frame.pageId),
		}))
})

const crud = useListItemActions({
	queryKey: ['pages'],
	rename: ({ id, name }) => trpc.adminPages.update.mutate({ pageId: id, name }),
	changeSlug: ({ id, slug }) => trpc.adminPages.update.mutate({ pageId: id, slug }),
	publish: ({ id, published }) => trpc.adminPages.update.mutate({ pageId: id, published }),
	delete: (id) => trpc.adminPages.delete.mutate({ pageId: id }),
	deleteMessage: (_id, name) => `Delete "${name}"? This cannot be undone.`,
})

const setDefault = useReloadingMutation(['pages'], async (pageId: number | null) => {
	await trpc.adminPages.setDefaultFrame.mutate({ pageId })
	await rereadDefaultFrame(queryClient)
})
</script>
