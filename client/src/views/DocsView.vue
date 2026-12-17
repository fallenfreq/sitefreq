<template>
	<SfPageShell :title="doc?.title ?? 'Docs'">
		<!-- The docs are the repo's own files, so their HTML is trusted. -->
		<div v-if="ready" class="sl-stack sf-gap-lg">
			<!-- eslint-disable-next-line vue/no-v-html -- the repo's own docs, not anyone's input -->
			<div v-if="doc" class="sl-stack sf-gap-md" @click="follow" v-html="doc.html" />
			<p v-else-if="failed">
				This doc couldn't be loaded just now. Try again later.
				<RouterLink to="/docs" class="sf">All docs</RouterLink>
			</p>
			<p v-else>
				There's no doc at this address.
				<RouterLink to="/docs" class="sf">All docs</RouterLink>
			</p>
			<nav v-if="isEntry" aria-label="The docs" class="sl-stack sf-gap-md">
				<section v-for="group in contents" :key="group.heading" class="sl-stack sf-gap-xs">
					<h2 :id="sectionId(group.heading)" class="sf-heading-2">{{ group.heading }}</h2>
					<ul v-if="group.entries.length" class="sl-stack sf-gap-2xs">
						<li v-for="entry in group.entries" :key="entry.to">
							<RouterLink :to="entry.to" class="sf">{{ entry.title }}</RouterLink>
						</li>
					</ul>
					<section
						v-for="part in group.parts"
						:key="part.heading"
						class="sl-stack sf-gap-2xs"
					>
						<h3 :id="sectionId(part.heading)" class="sf-heading-3">
							{{ part.heading }}
						</h3>
						<ul class="sl-stack sf-gap-2xs">
							<li v-for="entry in part.entries" :key="entry.to">
								<RouterLink :to="entry.to" class="sf">{{ entry.title }}</RouterLink>
							</li>
						</ul>
					</section>
				</section>
			</nav>
			<nav
				v-if="doc && (previous || next)"
				aria-label="Previous and next"
				class="sl-cluster sf-gap-lg"
			>
				<RouterLink v-if="previous" :to="previous.to"
					>Previous: {{ previous.title }}</RouterLink
				>
				<RouterLink v-if="next" :to="next.to">Next: {{ next.title }}</RouterLink>
			</nav>
		</div>
	</SfPageShell>
</template>

<script setup lang="ts">
import SfPageShell from '#/components/ui/SfPageShell.vue'
// The docs at /docs: the entry page (the design system's Introduction, then its contents: the
// Guide in order, the Reference, and the rest), and each doc at its path in docs/ without .md (a
// folder's README at the folder's path). A Guide page ends with the pages before and after it.
// Public docs are built into the site; an admin also gets the maintainers' docs from the server
// (api/scripts/maintainerDocs.ts). A link goes only where its reader can follow; otherwise it's
// plain text.
import { hasRole, whenSignInKnown } from '#/services/session'
import { INTRODUCTION, parseDoc, renderDoc, routeOf, sectionId, type Reader } from '#/utils/docs'
import { citedDoc, CONTENTS, docsContents } from '@sitefreq/design-system/docs'
import { publicDocs, rootDocs } from 'virtual:public-docs'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

type Doc = ReturnType<typeof parseDoc>

const route = useRoute()
const router = useRouter()

const PUBLIC = new Map(publicDocs.map(({ file, source }) => [file, parseDoc(source, file)]))

// The maintainers' docs, for an admin: their index, and each one once opened. null: it couldn't
// be had just now, so it's asked for again at the next address.
const signInKnown = ref(false)
void whenSignInKnown().then(() => (signInKnown.value = true))
const isAdmin = computed(() => hasRole('admin'))
const hidden = shallowRef<Map<string, string> | null | undefined>()
const opened = shallowRef(new Map<string, Doc | null>())

watch(
	() => [isAdmin.value, route.path] as const,
	async ([admin], _, onCleanup) => {
		let current = true
		onCleanup(() => (current = false))
		if (!admin) return void (hidden.value = undefined)
		if (hidden.value) return
		hidden.value = undefined
		const index = await fetch('/maintainer-docs/index.json')
			.then((answer): Promise<unknown> =>
				answer.ok ? answer.json() : Promise.reject(answer.status),
			)
			.catch((error: unknown) => {
				console.warn("Couldn't list the maintainers' docs:", error)
				return null
			})
		if (current)
			hidden.value =
				index === null
					? null
					: new Map(
							(Array.isArray(index) ? index : []).flatMap((entry: unknown) =>
								isIndexEntry(entry) ? [[entry.file, entry.title]] : [],
							),
						)
	},
	{ immediate: true },
)

const isIndexEntry = (entry: unknown): entry is { file: string; title: string } =>
	typeof entry === 'object'
	&& entry !== null
	&& 'file' in entry
	&& typeof entry.file === 'string'
	&& 'title' in entry
	&& typeof entry.title === 'string'

// Whether this reader can open a doc: a public one, or a maintainers' one for an admin.
const canOpen = (file: string) => PUBLIC.has(file) || (hidden.value?.has(file) ?? false)

// What this reader's links depend on: the docs they can open, and every doc a citation could
// name that they know of, from the repo's root.
const reader = computed<Reader>(() => ({
	canOpen,
	titleOf: (file) => PUBLIC.get(file)?.title ?? hidden.value?.get(file),
	docs: [
		...rootDocs,
		'docs/glossary.md',
		...[...PUBLIC.keys(), ...(hidden.value?.keys() ?? [])].map((file) => 'docs/' + file),
	],
}))

const path = computed(() => {
	const param = route.params['path']
	return (Array.isArray(param) ? param.join('/') : (param ?? '')).replace(/\/$/, '')
})

// The doc at this address: the Introduction on the entry page.
const file = computed(() => {
	if (!path.value) return INTRODUCTION
	return [`${path.value}.md`, `${path.value}/README.md`].find(canOpen)
})

watch(
	file,
	async (wanted) => {
		if (!wanted || PUBLIC.has(wanted) || opened.value.get(wanted)) return
		// A doc that failed before is asked for again, and not shown as failed meanwhile.
		if (opened.value.has(wanted)) {
			const others = new Map(opened.value)
			others.delete(wanted)
			opened.value = others
		}
		const found = await fetch(`/maintainer-docs/${wanted}`)
			.then(async (answer) => (answer.ok ? parseDoc(await answer.text(), wanted) : null))
			.catch((error: unknown) => {
				console.warn(`Couldn't load ${wanted}:`, error)
				return null
			})
		opened.value = new Map(opened.value).set(wanted, found)
	},
	{ immediate: true },
)

// Ready once it's known whether this reader is an admin, an admin's index is in, and a
// maintainers' doc they opened has come.
const ready = computed(() => {
	if (!signInKnown.value || (isAdmin.value && hidden.value === undefined)) return false
	const wanted = file.value
	return !wanted || PUBLIC.has(wanted) || opened.value.has(wanted)
})

// A doc that couldn't be had, or, for an admin, the maintainers' index (any address but the
// entry page's that isn't a public doc might be one of theirs).
const failed = computed(() =>
	file.value
		? opened.value.get(file.value) === null
		: isAdmin.value && hidden.value === null && !!path.value,
)

const isEntry = computed(() => file.value === INTRODUCTION)

// The doc at this address, drawn for this reader.
const doc = computed(() => {
	const wanted = file.value
	const found = wanted && (PUBLIC.get(wanted) ?? opened.value.get(wanted))
	if (!wanted || !found) return undefined
	return { title: found.title, html: renderDoc(wanted, found.body, reader.value) }
})

interface Entry {
	to: string
	title: string
}

// A doc in the contents, if this reader can open it, by the title the contents give it.
function entryOf({ path, title }: { path: string; title: string }): Entry[] {
	const found = citedDoc('docs/' + INTRODUCTION, path, reader.value.docs)?.replace(/^docs\//, '')
	if (found === 'glossary.md') return [{ to: '/glossary', title }]
	return found && canOpen(found) ? [{ to: routeOf(found), title }] : []
}

// The Introduction's contents (docs/design-system/README.md, "The Guide" onward): each top
// heading with its docs and its parts, then any doc this reader can open that they don't list.
const contents = computed(() => {
	const introduction = publicDocs.find(({ file }) => file === INTRODUCTION)?.source ?? ''
	const groups: {
		heading: string
		entries: Entry[]
		parts: { heading: string; entries: Entry[] }[]
	}[] = []
	for (const { heading, depth, docs } of docsContents(introduction)) {
		const entries = docs.flatMap(entryOf)
		if (depth === 2) groups.push({ heading, entries, parts: [] })
		else if (entries.length) groups.at(-1)?.parts.push({ heading, entries })
	}
	const listed = new Set(
		groups
			.flatMap((group) => [group, ...group.parts])
			.flatMap((part) => part.entries.map((entry) => entry.to)),
	)
	const others = [
		...[...PUBLIC].map(([file, { title }]) => ({ file, title })),
		...[...(hidden.value ?? [])].map(([file, title]) => ({ file, title })),
	]
		.filter(({ file }) => file !== INTRODUCTION && !listed.has(routeOf(file)))
		.sort((a, b) => a.file.localeCompare(b.file))
		.map(({ file, title }) => ({ to: routeOf(file), title }))
	if (others.length) groups.push({ heading: 'Other docs', entries: others, parts: [] })
	return groups.filter((group) => group.entries.length || group.parts.length)
})

// The Guide in order, from the Introduction: each page's Previous and Next.
const guide = computed(() => [
	{ to: routeOf(INTRODUCTION), title: PUBLIC.get(INTRODUCTION)?.title ?? '' },
	...(contents.value
		.find((group) => group.heading === CONTENTS)
		?.parts.flatMap((part) => part.entries) ?? []),
])
const place = computed(() =>
	file.value ? guide.value.findIndex((entry) => entry.to === routeOf(file.value ?? '')) : -1,
)
const previous = computed(() => (place.value > 0 ? guide.value[place.value - 1] : undefined))
const next = computed(() => (place.value === -1 ? undefined : guide.value[place.value + 1]))

// A link inside a doc goes through the router, so the page doesn't reload.
function follow(event: MouseEvent) {
	const link = event.target instanceof Element ? event.target.closest('a') : null
	const href = link?.getAttribute('href')
	if (!href?.startsWith('/') || event.metaKey || event.ctrlKey) return
	event.preventDefault()
	void router.push(href)
}

// Scroll to the section a link names once the doc is on the page.
watch(
	() => [doc.value, route.hash],
	async () => {
		await nextTick()
		if (route.hash)
			document.getElementById(decodeURIComponent(route.hash.slice(1)))?.scrollIntoView()
		else window.scrollTo(0, 0)
	},
	{ immediate: true },
)
</script>
