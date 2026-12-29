import { useLeaveGuard } from '#/saving/leaveGuard'
import { newSaveKey, saveOver, type SaveKey } from '#/saving/saveOver'
import { errorMessage, refusedInput } from '#/services/errors'
import { readJson } from '#/siteData/readJson'
import { siteDataKey } from '#/siteData/siteData'
import { trpc } from '#/trpc'
import type { AppRouter } from '@sitefreq/api/appRouter'
import { useMutation, useQuery } from '@tanstack/vue-query'
import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server'
import { computed, inject, ref, watch } from 'vue'

type StoredEntry = inferRouterOutputs<AppRouter>['adminSiteData']['list'][number]
type EntrySave = inferRouterInputs<AppRouter>['adminSiteData']['save']

/** An entry of the site's saved data as it's edited. */
export interface OpenEntry extends SaveKey, Omit<StoredEntry, 'version'> {
	/** Its text as last read or saved. */
	savedText: string
	state: 'idle' | 'saving' | 'saved'
	/** Why it wasn't saved; none when it was, or once it's edited again. */
	problem: string | null
	/** The problem is in what's written, not in saving it. */
	isRefused: boolean
}

const opened = ({ version, ...stored }: StoredEntry): OpenEntry => ({
	...stored,
	...newSaveKey(version),
	savedText: stored.text,
	state: 'idle',
	problem: null,
	isRefused: false,
})

/** The site's saved data to edit, each entry saved by itself. Leaving with one unsaved asks. */
export function useDataEntries() {
	const siteData = inject(siteDataKey)
	const { data, isPending, isLoadingError } = useQuery({
		queryKey: ['adminSiteData'],
		queryFn: () => trpc.adminSiteData.list.query(),
		// Not kept once the page is left: an entry opens with what the server has now.
		gcTime: 0,
	})

	const entries = ref<OpenEntry[]>([])
	const isUnsaved = (entry: OpenEntry) => entry.text !== entry.savedText
	// Read again (on coming back to the tab), one being edited or saved stays as it is, with the
	// version it was opened at: a save of it then asks before going over somebody else's.
	watch(
		data,
		(stored) => {
			entries.value = (stored ?? []).map((read) => {
				const open = entries.value.find(({ id }) => id === read.id)
				const isKept =
					open
					&& (isUnsaved(open) || open.state === 'saving' || read.version <= open.version)
				return isKept ? open : opened(read)
			})
		},
		{ immediate: true },
	)

	// The page says itself why a save failed.
	const save = useMutation({
		mutationFn: (input: EntrySave) => trpc.adminSiteData.save.mutate(input),
		meta: { showsOwnError: true },
	})

	async function saveNow(entry: OpenEntry) {
		const sent = entry.text
		const read = entry.editedAs === 'json' ? readJson(sent) : { value: sent }
		if ('problem' in read) {
			entry.problem = read.problem
			entry.isRefused = true
			return
		}
		const { id } = entry
		entry.problem = null
		entry.isRefused = false
		entry.state = 'saving'
		let tidied = sent
		try {
			const outcome = await saveOver(entry, {
				send: async (order) => {
					const saved = await save.mutateAsync({ id, value: read.value, ...order })
					tidied = saved.text
					return saved
				},
				versionNow: async () => {
					const now = await trpc.adminSiteData.list.query()
					return now.find((stored) => stored.id === id)?.version ?? null
				},
				question:
					'This was saved somewhere else after you opened it. Save over that version with yours?',
			})
			if (outcome !== 'saved') {
				entry.state = 'idle'
				entry.problem = 'Not saved. Your changes are still here.'
				return
			}
			entry.savedText = tidied
			// What's typed while it saved stays, unsaved.
			if (entry.text === sent) entry.text = tidied
			entry.state = isUnsaved(entry) ? 'idle' : 'saved'
			// This page's own header and footer. It's saved whether or not this arrives.
			trpc.publicSiteData.get
				.query()
				.then((now) => siteData && Object.assign(siteData, now), console.error)
		} catch (error) {
			console.error(error)
			entry.state = 'idle'
			entry.problem = errorMessage(error)
			entry.isRefused = refusedInput(error)
		}
	}

	const saving = ref<Promise<void> | null>(null)
	/** Saves an entry; one at a time, as two could each have a question to ask. */
	async function saveEntry(entry: OpenEntry) {
		if (saving.value) return
		saving.value = saveNow(entry)
		await saving.value
		saving.value = null
	}
	/** An entry's text changed: what was said of its last save no longer holds. */
	function onEdited(entry: OpenEntry) {
		entry.problem = null
		entry.isRefused = false
		if (entry.state === 'saved') entry.state = 'idle'
	}

	useLeaveGuard({
		hasUnsaved: () => entries.value.some(isUnsaved),
		saveUnderWay: () => saving.value,
		question: 'Leave without saving your changes?',
	})

	return {
		entries,
		isPending,
		isLoadingError,
		isSaving: computed(() => saving.value !== null),
		saveEntry,
		onEdited,
	}
}
