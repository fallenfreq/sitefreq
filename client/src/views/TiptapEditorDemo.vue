<script setup lang="ts">
import EditorExitButton from '#/components/editor/EditorExitButton.vue'
import TiptapEditor from '#/components/editor/TiptapEditor.vue'
import SfStatusDisplay from '#/components/ui/SfStatusDisplay.vue'
import { newFrameContent } from '#/pageFrames/defaultFrame'
import { useLeaveGuard } from '#/saving/leaveGuard'
import { notifyError } from '#/services/errors'
import { useEditorStore } from '#/stores/editorStore'
import { slugOfParts } from '@sitefreq/api/publicPageReads'
import { useQueryClient } from '@tanstack/vue-query'
import type { Content, Editor } from '@tiptap/vue-3'
import { ref, shallowRef, watch } from 'vue'
import { useRoute, type RouteLocationNormalized } from 'vue-router'
import initialContent from '../config/editor/initialContent.html?raw'

const route = useRoute()
const queryClient = useQueryClient()
const store = useEditorStore()

// The view stays while its address changes (Back or Forward to another page in the editor), so
// each address opens in a new editor, as arriving does: undo and Save can't reach the page before.
// Only what the address opens counts (what whatOpens reads), not its hash.
const opens = (at: RouteLocationNormalized) =>
	JSON.stringify([
		slugOfParts(at.params['slug']),
		at.query['seed'],
		at.query['autoTag'],
		at.query['frame'],
	])
// Saving a new page gives it an address; that's the page already open, so it stays.
const isOpenPage = (at: RouteLocationNormalized) => {
	const slug = slugOfParts(at.params['slug'])
	return slug !== '' && slug === store.page?.slug
}
const opened = ref(0)
watch(
	() => opens(route),
	() => {
		if (route.meta.editor && !isOpenPage(route)) opened.value++
	},
)

// A new page's first save gives it an address: a move waiting for that save still waits.
useLeaveGuard({
	hasUnsaved: () => store.hasUnsavedChanges,
	saveUnderWay: store.saveUnderWay,
	question: 'Leave without saving your changes?',
	addresses: {
		isPlaceOnShown: (to, from) => to.meta.editor === true && opens(to) === opens(from),
		isShown: (to) => to.meta.editor === true && isOpenPage(to),
	},
})

interface Opening {
	content: Content
	page: Awaited<ReturnType<typeof store.fetchPage>>
	autoTag: number | null
}

// What the address opens, worked out before its editor is made so the editor opens with it: the
// demo, the layout test cases, a stored page, a new page frame, or a new page (autoTag: saved into that
// collection).
const opening = shallowRef<Opening | null>(null)
const problem = ref<string | null>(null)
// Content that isn't a document, or that the editor refuses.
const cantOpen = "This page can't be opened."

watch(opened, () => open(opened.value), { immediate: true })

async function open(at: number) {
	opening.value = null
	problem.value = null
	try {
		const next = await whatOpens()
		// The address moved on meanwhile: that one opens instead.
		if (opened.value !== at) return
		if (typeof next === 'string') problem.value = next
		else opening.value = next
	} catch (error) {
		// Only fetching throws: the page didn't arrive. The page says so, the toast why
		// (docs/errors.md, "In the browser").
		notifyError(error)
		if (opened.value === at) problem.value = "This page couldn't be loaded."
	}
}

// What the address opens, or why it can't (the message).
async function whatOpens(): Promise<Opening | string> {
	const { seed, autoTag, frame } = route.query
	if (seed === 'true') return { content: initialContent, page: null, autoTag: null }
	// The layout test cases (client/e2e), downloaded only when asked for.
	if (seed === 'tests') {
		const { default: testContent } = await import('../config/editor/testContent.html?raw')
		return { content: testContent, page: null, autoTag: null }
	}
	if (frame === 'new')
		return {
			content: (await newFrameContent(queryClient)) as Content,
			page: null,
			autoTag: null,
		}
	const raw = Number(autoTag)
	const tag = Number.isInteger(raw) && raw > 0 ? raw : null
	const slug = slugOfParts(route.params['slug'])
	if (!slug) return { content: '', page: null, autoTag: tag }
	const page = await store.fetchPage(slug)
	if (!page) return "There's no page at this address."
	// Anything but a document can't be opened: TipTap opens null as an empty page and a string
	// as HTML.
	let content: unknown
	try {
		content = JSON.parse(page.contentJson)
	} catch {
		return cantOpen
	}
	if (typeof content !== 'object' || content === null) return cantOpen
	return { content: content as Content, page, autoTag: tag }
}

// The page opens in the store with its editor, once that has taken its content. An editor that
// refuses its content never gets there, so Save can't reach that page.
const pageOpened = (editor: Editor) => {
	if (opening.value) store.openPage(editor, opening.value.page, opening.value.autoTag)
}
</script>

<template>
	<!-- Without the site's header, the editor's other screens have Exit too. -->
	<SfStatusDisplay v-if="problem" state="error" :message="problem">
		<EditorExitButton />
	</SfStatusDisplay>
	<TiptapEditor
		v-else-if="opening"
		:key="opened"
		:content="opening.content"
		@opened="pageOpened"
		@closed="store.closePage"
		@refused="problem = cantOpen"
	/>
	<SfStatusDisplay v-else state="loading" message="Loading editor…">
		<EditorExitButton />
	</SfStatusDisplay>
</template>
