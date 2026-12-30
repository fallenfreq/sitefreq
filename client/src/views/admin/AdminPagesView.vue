<template>
	<SfPageShell title="Pages">
		<template #actions>
			<SfIconButton icon="plus" tooltip="New page" @click="onNewPage" />
		</template>

		<SfTextField
			v-model="search"
			type="search"
			placeholder="Search by name or slug…"
			aria-label="Search pages"
		/>

		<AdminList
			:loading="isPending"
			:load-failed="isLoadingError"
			:empty="!filteredPages.length"
			empty-message="No pages found."
		>
			<template #header>
				<th class="sf">Name</th>
				<th class="sf">Slug</th>
				<th class="sf">Tags</th>
				<th class="sf">Published</th>
				<th class="sf sl-pin-right sf-boundary-left" />
			</template>
			<AdminListItem
				v-for="page in filteredPages"
				:key="page.pageId"
				:name="page.name"
				:slug="page.slug"
				:published="page.published"
				:address-problem="page.addressTaken"
				@update:published="(v) => crud.onPublish(page.pageId, v)"
			>
				<template #meta>
					<span v-if="!tagsLoaded" class="sf-text-xs sf-loudness-1">
						{{ tagsLoadFailed ? "Couldn't be loaded" : 'Loading…' }}
					</span>
					<div v-else class="sl-cluster sf-gap-2xs">
						<span
							v-if="!pageTags.get(page.pageId)?.length"
							class="sf-text-xs sf-loudness-1"
							>—</span
						>
						<template v-else>
							<span
								v-for="t in (pageTags.get(page.pageId) ?? []).slice(0, 2)"
								:key="t.tagId"
								class="sf-tag sf-single-line sf-size-2xs sf-loudness-2"
								>{{ t.name }}</span
							>
							<span
								v-if="(pageTags.get(page.pageId)?.length ?? 0) > 2"
								class="sf-counter sf-single-line sf-size-2xs sf-loudness-1"
								>+{{ (pageTags.get(page.pageId)?.length ?? 0) - 2 }}</span
							>
						</template>
						<SfPopover class="sf-size-xs">
							<template #trigger="trigger">
								<SfIconButton
									v-bind="trigger"
									icon="edit"
									tooltip="Edit tags"
									size="2xs"
									class="sf-is-contained"
									:aria-label="`Edit tags for ${page.name || page.slug}`"
								/>
							</template>
							<div class="sl-stack sf-gap-xs">
								<span
									:id="`tags-label-${page.pageId}`"
									class="sf-text-sm sf-loudness-1"
								>
									Tags
								</span>
								<div
									v-if="allTags?.length"
									role="group"
									:aria-labelledby="`tags-label-${page.pageId}`"
									class="sl-stack sf-gap-2xs"
									@change="onTagsChange(page.pageId, $event)"
								>
									<label
										v-for="t in allTags"
										:key="t.tagId"
										class="sl-cluster sf-gap-xs"
									>
										<input
											type="checkbox"
											class="sf"
											:value="t.tagId"
											:checked="
												pageTags
													.get(page.pageId)
													?.some((a) => a.tagId === t.tagId)
											"
										/>
										{{ t.name }}
									</label>
								</div>
								<p v-else class="sf-text-sm">No tags yet.</p>
							</div>
						</SfPopover>
					</div>
				</template>
				<template #actions>
					<li>
						<SfMenuItem :to="editorPageLink(page.slug)">Edit</SfMenuItem>
					</li>
					<li>
						<SfMenuItem :to="pageLink(page.slug)">View</SfMenuItem>
					</li>
					<li>
						<SfMenuItem @click="crud.onRename(page.pageId, page.name || page.slug)">
							Rename
						</SfMenuItem>
					</li>
					<li>
						<SfMenuItem @click="crud.onChangeSlug(page.pageId, page.slug)">
							Change slug
						</SfMenuItem>
					</li>
					<li>
						<SfMenuItem
							variant="danger"
							@click="crud.onDelete(page.pageId, page.name || page.slug)"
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
import SfIconButton from '#/components/ui/SfIconButton.vue'
import SfMenuItem from '#/components/ui/SfMenuItem.vue'
import SfPageShell from '#/components/ui/SfPageShell.vue'
import SfPopover from '#/components/ui/SfPopover.vue'
import SfTextField from '#/components/ui/SfTextField.vue'
import { oldAddressSlugMessage, useListItemActions } from '#/composables/useListItemActions'
import { editorPageLink, pageLink } from '#/router/pageLinks'
import { noAnswer } from '#/services/failureKinds'
import { useAllPages } from '#/services/pages'
import { useAllTags } from '#/services/tags'
import { trpc } from '#/trpc'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const { data: pages, isPending, isLoadingError } = useAllPages()
const { data: allTags, isLoadingError: allTagsLoadFailed } = useAllTags()
const { data: tagAssignments, isLoadingError: assignmentsLoadFailed } = useQuery({
	queryKey: ['pages', 'tag-assignments'],
	queryFn: () => trpc.adminPages.listTagAssignments.query(),
})
// A page's tags show, and can be changed, once both lists have loaded: before, a page would read
// as having none.
const tagsLoaded = computed(() => allTags.value !== undefined && tagAssignments.value !== undefined)
const tagsLoadFailed = computed(() => allTagsLoadFailed.value || assignmentsLoadFailed.value)
const search = ref('')

const filteredPages = computed(() => {
	const q = search.value.toLowerCase()
	// Page frames have a list of their own (AdminFramesView.vue).
	return (pages.value ?? []).filter(
		(p) => !p.isFrame && (p.name.toLowerCase().includes(q) || p.slug.includes(q)),
	)
})

const pageTags = computed(() => {
	const map = new Map<number, { tagId: number; name: string }[]>()
	for (const a of tagAssignments.value ?? []) {
		const existing = map.get(a.pageId) ?? []
		existing.push({ tagId: a.tagId, name: a.name })
		map.set(a.pageId, existing)
	}
	return map
})

const crud = useListItemActions({
	queryKey: ['pages'],
	rename: ({ id, name }) => trpc.adminPages.update.mutate({ pageId: id, name }),
	changeSlug: ({ id, slug }) => trpc.adminPages.update.mutate({ pageId: id, slug }),
	publish: ({ id, published }) => trpc.adminPages.update.mutate({ pageId: id, published }),
	delete: (id) => trpc.adminPages.delete.mutate({ pageId: id }),
	slugMessage: oldAddressSlugMessage,
	deleteMessage: (_id, name) => `Delete "${name}"? This cannot be undone.`,
})

// Each tick saves only its own box, so it can't change the page's other tags (docs/database.md,
// "A write sends only what changed"). Saves for one page run one after another, in the order
// ticked. A failed save says why, and its box goes back to what the server has: what the box's
// last save left, or else what was loaded. Unless the box was ticked again meanwhile: that save
// decides it.
const setTag = useMutation({
	mutationFn: (input: { pageId: number; tagId: number; tagged: boolean }) =>
		trpc.adminPages.setTag.mutate(input),
})
const tagSaves = new Map<number, Promise<unknown>>()
const lastTicks = new Map<string, object>()
const savedTicks = new Map<string, boolean>()
const onTagsChange = (pageId: number, event: Event) => {
	const box = event.target as HTMLInputElement
	const tick = { pageId, tagId: Number(box.value), tagged: box.checked }
	const boxKey = `${pageId}:${tick.tagId}`
	const thisTick = {}
	lastTicks.set(boxKey, thisTick)
	const save = (tagSaves.get(pageId) ?? Promise.resolve()).then(() => setTag.mutateAsync(tick))
	// Reload only once no newer save is waiting — a reload in between would put back
	// ticks the user has since changed.
	const tail: Promise<unknown> = save
		.then(
			async () => {
				savedTicks.set(boxKey, tick.tagged)
				if (tagSaves.get(pageId) === tail) await crud.invalidate()
			},
			async (error: unknown) => {
				// At once: Vue won't, as its data hasn't changed.
				if (lastTicks.get(boxKey) === thisTick) {
					const loaded = pageTags.value.get(pageId)?.some((a) => a.tagId === tick.tagId)
					box.checked = savedTicks.get(boxKey) ?? loaded ?? false
				}
				// Then the list reloads, to show what the server has, if it answered: with no
				// answer, a reload would get none either.
				if (!noAnswer(error)) await crud.invalidate()
			},
		)
		// A failed reload mustn't block the next save in the chain.
		.catch(() => undefined)
	tagSaves.set(pageId, tail)
}

// A new page opens in the editor, and is made at its first Save, which asks its name.
const onNewPage = () => router.push({ name: 'editor' })
</script>
