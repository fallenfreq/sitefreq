import type { CodeProblem } from '#/editor/extensions/codeProblems'
import { useLeaveGuard } from '#/saving/leaveGuard'
import { newSaveKey, saveOver, type SaveKey } from '#/saving/saveOver'
import { announce } from '#/services/announce'
import { errorMessage } from '#/services/errors'
import { placeInJson, readJson } from '#/siteData/readJson'
import { siteDataKey } from '#/siteData/siteData'
import { trpc } from '#/trpc'
import type { AppRouter } from '@sitefreq/api/appRouter'
import { takenBy } from '@sitefreq/api/siteDataEntries'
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
	/** What's wrong with what's written, from a save of it until it's put right. */
	refusal: string | null
	/** Why it wasn't saved, with nothing wrong in it; none once it's edited again. */
	saveProblem: string | null
}

const opened = ({ version, ...stored }: StoredEntry): OpenEntry => ({
	...stored,
	...newSaveKey(version),
	savedText: stored.text,
	state: 'idle',
	refusal: null,
	saveProblem: null,
})

/** What's written in an entry, by the rules the server saves it by, or all that's wrong with it. */
function read({ id, editedAs, text }: OpenEntry): { value: unknown } | { problems: CodeProblem[] } {
	const written = editedAs === 'json' ? readJson(text) : { value: text }
	if ('problem' in written) return { problems: [written.problem] }
	const taken = takenBy(id, written.value)
	if ('value' in taken) return taken
	return {
		problems: taken.refusals.map(({ path, isName, message }) => ({
			...placeInJson(text, path, isName),
			message,
		})),
	}
}
/** What's wrong with what's written in an entry, and where. */
export function problemsIn(entry: OpenEntry): CodeProblem[] {
	const written = read(entry)
	return 'problems' in written ? written.problems : []
}
const refusalOf = (problems: readonly CodeProblem[]) =>
	problems.map(({ message }) => message).join('\n') || null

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
		entry.saveProblem = null
		const written = read(entry)
		if ('problems' in written) {
			entry.refusal = refusalOf(written.problems)
			if (entry.refusal) announce(entry.refusal)
			return
		}
		const { id } = entry
		entry.state = 'saving'
		let tidied = sent
		try {
			const outcome = await saveOver(entry, {
				send: async (order) => {
					const saved = await save.mutateAsync({ id, value: written.value, ...order })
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
				entry.saveProblem = 'Not saved. Your changes are still here.'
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
			entry.saveProblem = errorMessage(error)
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
	/** An entry's text changed. One refused stays so until it's right, saying what's wrong now; what
	 * else was said of its last save no longer holds. */
	function onEdited(entry: OpenEntry) {
		if (entry.refusal !== null) entry.refusal = refusalOf(problemsIn(entry))
		entry.saveProblem = null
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
