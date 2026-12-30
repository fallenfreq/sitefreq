import { usesRefusing } from '#/componentSettings/dataUses'
import { usePageComponents } from '#/config/editor/pageComponents'
import type { CodeProblem } from '#/editor/extensions/codeProblems'
import { useLeaveGuard } from '#/saving/leaveGuard'
import { newSaveKey, saveOver, type SaveKey } from '#/saving/saveOver'
import { announce } from '#/services/announce'
import { errorMessage, logProblem } from '#/services/errors'
import { showConfirm } from '#/services/promptModal'
import { takeSiteData, useAllSiteData } from '#/siteData/siteData'
import {
	problemsIn,
	problemsInType,
	problemsOf,
	readEntry,
	readType,
} from '#/siteData/writtenEntry'
import { trpc } from '#/trpc'
import { addedEntryId, isTextType, STARTING_ENTRY_TYPE } from '@sitefreq/api/addedDataEntries'
import type { AppRouter } from '@sitefreq/api/appRouter'
import { siteDataEntryId } from '@sitefreq/api/siteDataEntries'
import { useMutation, useQuery } from '@tanstack/vue-query'
import type { inferRouterOutputs } from '@trpc/server'
import { computed, ref, watch } from 'vue'

type StoredEntry = inferRouterOutputs<AppRouter>['adminSiteData']['list'][number]

/** An entry of the site's saved data as it's edited. */
export interface OpenEntry extends SaveKey, Omit<StoredEntry, 'version'> {
	/** Its text and its type, as last read or saved. */
	savedText: string
	savedType: string | null
	state: 'idle' | 'saving' | 'saved'
	/** What's wrong with what's written, and with its type, from a save of it until it's put right. */
	refusal: string | null
	typeRefusal: string | null
	/** Why it wasn't saved, with nothing wrong in it; none once it's edited again. */
	saveProblem: string | null
}

const opened = ({ version, ...stored }: StoredEntry): OpenEntry => ({
	...stored,
	...newSaveKey(version),
	savedText: stored.text,
	savedType: stored.type,
	state: 'idle',
	refusal: null,
	typeRefusal: null,
	saveProblem: null,
})

const refusalOf = (problems: readonly CodeProblem[]) =>
	problems.map(({ message }) => message).join('\n') || null

/** The site's saved data to edit, each entry saved by itself. Leaving with one unsaved asks. */
export function useDataEntries() {
	const siteData = useAllSiteData()
	const { data, isPending, isLoadingError, refetch } = useQuery({
		queryKey: ['adminSiteData'],
		queryFn: () => trpc.adminSiteData.list.query(),
		// Not kept once the page is left: an entry opens with what the server has now.
		gcTime: 0,
	})

	// Where pages give a component's setting a value of these, to say when one doesn't fit there.
	const { data: settingUses } = useQuery({
		queryKey: ['adminSiteData', 'settingUses'],
		queryFn: () => trpc.adminSiteData.settingUses.query(),
		gcTime: 0,
	})
	const components = usePageComponents()
	/** What pages' components can't show of an entry as it's written, in words. It can still be saved. */
	const refusedOnPages = (entry: OpenEntry): string[] => {
		const written = readEntry(entry)
		return 'value' in written
			? usesRefusing(settingUses.value ?? [], components, entry.id, written.value)
			: []
	}

	const entries = ref<OpenEntry[]>([])
	const isUnsaved = (entry: OpenEntry) =>
		entry.text !== entry.savedText || entry.type !== entry.savedType
	// Read again (on coming back to the tab), one being edited or saved stays as it is, with the
	// version it was opened at: a save of it then asks before going over somebody else's.
	watch(
		data,
		(stored) => {
			// One with changes unsaved stays though it was deleted elsewhere: its Save says so.
			const gone = entries.value.filter(
				(open) => isUnsaved(open) && !stored?.some(({ id }) => id === open.id),
			)
			const listed = (stored ?? []).map((read) => {
				const open = entries.value.find(({ id }) => id === read.id)
				const isKept =
					open
					&& (isUnsaved(open) || open.state === 'saving' || read.version <= open.version)
				return isKept ? open : opened(read)
			})
			entries.value = [...listed, ...gone]
		},
		{ immediate: true },
	)

	// The page says itself why one failed.
	const change = useMutation({
		mutationFn: (send: () => Promise<StoredEntry | Pick<StoredEntry, 'text' | 'version'>>) =>
			send(),
		meta: { showsOwnError: true },
	})
	const remove = useMutation({
		mutationFn: (id: string) => trpc.adminSiteData.delete.mutate({ id }),
		meta: { showsOwnError: true },
	})

	// This page's own header and footer, and the editor's words. The change is made whether or not this
	// arrives.
	const showChange = () =>
		trpc.publicSiteData.get.query().then(
			(now) => takeSiteData(siteData, now),
			(error: unknown) => logProblem(error, "The site's saved data couldn't be read"),
		)

	async function saveNow(entry: OpenEntry) {
		const sent = { text: entry.text, type: entry.type }
		entry.saveProblem = null
		const written = readEntry(entry)
		entry.typeRefusal = entry.type === null ? null : refusalOf(problemsInType(entry.type))
		entry.refusal = refusalOf(problemsOf(written))
		const refusals = [entry.typeRefusal, entry.refusal].filter((why) => why !== null)
		if (refusals.length || 'problems' in written) {
			announce(refusals.join('\n'))
			return
		}
		const { id, type } = entry
		const value = JSON.stringify(written.value)
		const platforms = siteDataEntryId.safeParse(id)
		entry.state = 'saving'
		let tidied = sent
		try {
			const outcome = await saveOver(entry, {
				send: async (order) => {
					const saved = await change.mutateAsync(() =>
						platforms.success
							? trpc.adminSiteData.save.mutate({
									id: platforms.data,
									value,
									...order,
								})
							: trpc.adminSiteData.saveAdded.mutate({
									id,
									type: type ?? '',
									value,
									...order,
								}),
					)
					tidied = { type, ...saved }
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
			entry.savedText = tidied.text
			entry.savedType = tidied.type
			// What's typed while it saved stays, unsaved.
			if (entry.text === sent.text) entry.text = tidied.text
			if (entry.type === sent.type) entry.type = tidied.type
			entry.state = isUnsaved(entry) ? 'idle' : 'saved'
			void showChange()
		} catch (error) {
			logProblem(error)
			entry.state = 'idle'
			entry.saveProblem = errorMessage(error)
		}
	}

	const saving = ref<Promise<void> | null>(null)
	// One at a time, as two could each have a question to ask.
	async function oneAtATime(work: () => Promise<void>) {
		if (saving.value) return
		saving.value = work()
		await saving.value
		saving.value = null
	}
	/** Saves an entry. */
	const saveEntry = (entry: OpenEntry) => oneAtATime(() => saveNow(entry))

	/** An entry's text or type changed. One refused stays so until it's right, saying what's wrong now; what
	 * else was said of its last save no longer holds. */
	function onEdited(entry: OpenEntry) {
		if (entry.type !== null) {
			const type = readType(entry.type)
			if ('value' in type) entry.editedAs = isTextType(type.value) ? 'text' : 'json'
			if (entry.typeRefusal !== null) entry.typeRefusal = refusalOf(problemsOf(type))
		}
		if (entry.refusal !== null) entry.refusal = refusalOf(problemsIn(entry))
		entry.saveProblem = null
		if (entry.state === 'saved') entry.state = 'idle'
	}

	const newName = ref('')
	const addProblem = ref<string | null>(null)
	/** Adds an entry of the name written: an empty text, to be written and typed where it now shows. */
	const addEntry = () =>
		oneAtATime(async () => {
			const name = addedEntryId.safeParse(newName.value.trim())
			addProblem.value = name.success ? null : (name.error.issues[0]?.message ?? null)
			if (!name.success) {
				if (addProblem.value) announce(addProblem.value)
				return
			}
			try {
				await change.mutateAsync(() =>
					trpc.adminSiteData.add.mutate({
						id: name.data,
						type: JSON.stringify(STARTING_ENTRY_TYPE),
						value: JSON.stringify(''),
						savedFrom: crypto.randomUUID(),
					}),
				)
				newName.value = ''
				announce(`${name.data} added`)
				await refetch()
				void showChange()
			} catch (error) {
				logProblem(error)
				addProblem.value = errorMessage(error)
				announce(addProblem.value)
			}
		})

	/** Deletes an entry an admin added, once they've said so. */
	const deleteEntry = (entry: OpenEntry) =>
		oneAtATime(async () => {
			const isSure = await showConfirm(`Delete ${entry.id}? This cannot be undone.`, {
				okText: 'Delete',
			})
			if (!isSure) return
			entry.saveProblem = null
			try {
				await remove.mutateAsync(entry.id)
				entries.value = entries.value.filter(({ id }) => id !== entry.id)
				announce(`${entry.id} deleted`)
				await refetch()
				void showChange()
			} catch (error) {
				logProblem(error)
				entry.saveProblem = errorMessage(error)
			}
		})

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
		refusedOnPages,
		onEdited,
		newName,
		addProblem,
		addEntry,
		deleteEntry,
	}
}
