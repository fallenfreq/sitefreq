import {
	codeWithCursor,
	cursorFromCode,
	lineOnScreen,
	scrollLineTo,
	type CodeCursor,
} from '#/editor/codeViewCursor'
import { cantKeepWords, cantReadWords } from '#/editor/codeViewProblems'
import { contentToSave } from '#/editor/contentToSave'
import { CODE_START } from '#/editor/extensions/codeProblems'
import { underEditorTopBar } from '#/editor/extensions/scrollClearOfEditorTopBar'
import { withDataAsText } from '#/editor/savedData/pieces'
import { rereadDefaultFrame } from '#/pageFrames/defaultFrame'
import { editorPageLink, pageLink } from '#/router/pageLinks'
import { newSaveKey, nextVersion, saveOver, type SaveKey } from '#/saving/saveOver'
import { notifyError } from '#/services/errors'
import { noAnswer } from '#/services/failureKinds'
import { showPrompt } from '#/services/promptModal'
import { hasRole } from '#/services/session'
import { notify } from '#/services/toast'
import { useDragHandleStore } from '#/stores/dragHandleStore'
import { trpc } from '#/trpc'
import { prettifyAroundCursor, whyNotFormatted } from '#/utils/codeFormatting'
import { cantKeep } from '#/utils/editor/cantKeep'
import { slugOfParts } from '@sitefreq/api/publicPageReads'
import { FRAME_PAGE_ID } from '@sitefreq/shared/pageFrames'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { closeHistory } from '@tiptap/pm/history'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { EditorState, NodeSelection, Selection, TextSelection } from '@tiptap/pm/state'
import { Transform } from '@tiptap/pm/transform'
import { createDocument, elementFromString, type Editor } from '@tiptap/vue-3'
import { defineStore } from 'pinia'
import { computed, nextTick, ref, shallowReactive, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'

type NewPage = Parameters<typeof trpc.adminPages.create.mutate>[0]
type ContentSave = Parameters<typeof trpc.adminPages.save.mutate>[0]
type StoredPage = NonNullable<Awaited<ReturnType<typeof trpc.adminPages.getBySlug.query>>>

/**
 * The page open in the editor: made as its editor opens, replaced by the next. A save keeps the
 * page it started on and writes its answer there, so one opened meanwhile is left alone.
 */
export interface OpenPage extends SaveKey {
	editor: Editor
	// A new page has none of these until its first save.
	pageId: number | null
	slug: string | null
	name: string | null
	// The name the server has, which a refused rename goes back to.
	savedName: string | null
	// The page frame it's shown in; none is the default.
	frameId: number | null
	// The collection a new page is saved into.
	autoTag: number | null
	// The page as it is, kept up to date as it changes, and as it opened or was last saved: what
	// tells edits from.
	doc: ProseMirrorNode
	savedDoc: ProseMirrorNode
	// Waiting: for a picture on its way.
	saveStatus: 'idle' | 'waiting' | 'saving' | 'error'
	// The save under way, from its start (its name question included) to its end.
	saving: Promise<void> | null
	// Closes the message that a refused save wasn't saved over, which the next save or leaving the
	// page makes untrue.
	closeNotSaved: (() => void) | null
}

// The page and its selection with saved data as it's written, as the code view shows it.
const asCodeShows = (state: EditorState): EditorState => {
	const { doc, selection } = withDataAsText(state.tr)
	return EditorState.create({ doc, selection })
}

export const useEditorStore = defineStore('editor', () => {
	// The app's router, as Pinia lets a store take what the app provides.
	const router = useRouter()
	const queryClient = useQueryClient()
	const codeViewDefault = false
	const isCodeView = ref(codeViewDefault)

	// Shallow both ways: a page opened replaces the one before, and changes to its own values show,
	// but its editor and documents stay TipTap's, not made reactive.
	const page = shallowRef<OpenPage | null>(null)
	const editor = computed(() => page.value?.editor ?? null)

	// Whether whoever edits could save, for the rest of the visit: an admin, or one whose sign-in
	// has since ended (a save refused), who can sign in again and save.
	const couldSave = ref(false)
	watch(
		() => hasRole('admin'),
		(admin) => {
			if (admin) couldSave.value = true
		},
		{ immediate: true },
	)

	/**
	 * The page the view opened, in its editor, which has taken its content (TiptapEditor): a stored
	 * page, or a new one, saved into the collection `autoTag` if there's one.
	 */
	const openPage = (opened: Editor, stored: StoredPage | null, autoTag: number | null) => {
		const open = shallowReactive<OpenPage>({
			editor: opened,
			pageId: stored?.pageId ?? null,
			slug: stored?.slug ?? null,
			name: stored?.name || null,
			savedName: stored?.name || null,
			frameId: stored?.frameId ?? null,
			autoTag,
			doc: opened.state.doc,
			savedDoc: opened.state.doc,
			saveStatus: 'idle',
			saving: null,
			closeNotSaved: null,
			...newSaveKey(stored?.version ?? 0),
		})
		opened.on('transaction', ({ editor: changed }) => {
			open.doc = changed.state.doc
		})
		page.value = open
		isCodeView.value = codeViewDefault
	}

	/** Its editor closed: no page is open, so Save can't write what opens next over it. */
	const closePage = (closed: Editor) => {
		if (page.value?.editor !== closed) return
		page.value.closeNotSaved?.()
		page.value = null
		isCodeView.value = codeViewDefault
	}

	// The code view's code (CodeView keeps it up to date) and the code the page holds: what the
	// code view opened with, or last put into the page. Code that differs from it is an edit.
	const code = ref('')
	const pageCode = ref('')

	// Changed code goes into the page as one edit, which Undo takes back. Returns why not if the
	// page can't read it, or would lose some of it.
	const applyCode = (): string | null => {
		const into = editor.value
		if (!into || code.value === pageCode.value) return null
		try {
			const doc = createDocument(code.value, into.schema, {}, { errorOnInvalidContent: true })
			const { lost } = cantKeep(into.schema, elementFromString(code.value))
			const [first] = lost
			if (first) {
				const more = lost.length - 1
				return cantKeepWords({
					...first,
					what: `${first.what}${more ? ` (and ${more} more)` : ''}`,
				})
			}
			into.commands.setContent(doc)
		} catch (error) {
			// TipTap's check quotes the last element it refused; its opening tag finds it. Anything
			// else says why: a value a setting can't take says what it takes (a Columns block's
			// columns: 2, 3 or 4), the code block's highlighter a language it doesn't have.
			const cause =
				error instanceof Error && error.cause instanceof Error ? error.cause.message : ''
			const tag = cause.match(/<[^>]*>/)?.[0]
			if (tag) return `The page can't read ${tag} in this code.`
			return error instanceof Error
				? cantReadWords(error.message)
				: "The page can't read this code."
		}
		pageCode.value = code.value
		return null
	}
	const codeProblem = (message: string) => notify({ variant: 'danger', message })

	// The code view's own editor while it shows, and where its cursor opens: its place in the code,
	// and its line's height on the screen.
	type CodeEditor = Pick<Editor, 'commands' | 'state' | 'view'>
	let codeEditor: CodeEditor | null = null
	let codeOpens: { cursor: CodeCursor | null; top: number } = { cursor: null, top: 0 }

	/** The code view's editor, made (CodeView): its cursor goes where the page's was. */
	const codeViewOpened = (opened: CodeEditor) => {
		codeEditor = opened
		const { cursor, top } = codeOpens
		if (cursor)
			opened.commands.setTextSelection({
				from: cursor.anchor + CODE_START,
				to: cursor.head + CODE_START,
			})
		opened.commands.focus(null, { scrollIntoView: false })
		scrollLineTo(opened.view, opened.state.selection.from, top)
	}

	// Where a place in the code view's document is in its code. Its select-all also takes in the code
	// block around the code.
	const inCode = (pos: number) => Math.min(Math.max(pos - CODE_START, 0), code.value.length)

	/** Lays the code view's code out afresh, as one edit, which Undo takes back. The cursor's line stays
	 * at the same height on the screen. */
	const formatCode = async () => {
		const box = codeEditor
		const written = code.value
		if (!box) return
		try {
			const { formatted, cursorOffset } = await prettifyAroundCursor(
				written,
				'html',
				inCode(box.state.selection.head),
			)
			// Typed in meanwhile, or left: what's there now isn't what was formatted.
			if (!isCodeView.value || codeEditor !== box || code.value !== written) return
			const { state, view } = box
			const top = lineOnScreen(view, state.selection.head)
			// Apart from what was typed just before, for Undo.
			const tr = closeHistory(state.tr)
			if (formatted !== written)
				tr.insertText(formatted, CODE_START, CODE_START + written.length)
			// Below 0 where Prettier can't say, as in blank code.
			const cursor = Math.max(cursorOffset, 0) + CODE_START
			view.dispatch(tr.setSelection(TextSelection.create(tr.doc, cursor)))
			// At once: TipTap's own comes a frame later, and a key pressed by then went elsewhere.
			view.focus()
			scrollLineTo(view, cursor, top)
			// Along a long line too.
			view.dispatch(view.state.tr.scrollIntoView())
		} catch (error) {
			notify({ variant: 'danger', message: whyNotFormatted(error) })
		}
	}

	// The page is written as code for the code view, which shows instead of it. Leaving puts what
	// changed into the page, and the keys back on it; code the page can't read keeps the code view
	// open. The cursor goes across both ways, its line at the same height on the screen
	// (codeViewCursor.ts).
	const toggleCodeView = async () => {
		const from = editor.value
		if (!from) return
		if (isCodeView.value) {
			const was = from.state.selection
			const problem = applyCode()
			if (problem) {
				codeProblem(problem)
				return
			}
			const at = codeEditor?.state.selection
			const top =
				codeEditor && at ? lineOnScreen(codeEditor.view, at.from) : underEditorTopBar()
			const written = code.value
			const cursor = at && { anchor: inCode(at.anchor), head: inCode(at.head) }
			codeEditor = null
			isCodeView.value = false
			// The page shows again, to be measured.
			await nextTick()
			if (editor.value !== from) return
			const { doc } = from.state
			// Where the code puts it, or else where it was. The code has saved data as it's written, so
			// it's found on the page with it so, and carried back.
			const asText = withDataAsText(new Transform(doc))
			const selection =
				(cursor
					&& cursorFromCode(written, cursor, asText.doc)?.map(
						doc,
						asText.mapping.invert(),
					))
				?? Selection.near(doc.resolve(Math.min(was.from, doc.content.size)))
			// The toolbar works on a block selected, not one around it, as on one the warnings'
			// count goes to (EditorTopBar).
			if (selection instanceof NodeSelection)
				useDragHandleStore().setActiveDepth(doc.resolve(selection.from).depth + 1)
			// The same selection is left as it is, with the marks set for what's typed next (bold
			// turned on at the cursor), which setting it again would drop.
			if (!selection.eq(from.state.selection))
				from.view.dispatch(from.state.tr.setSelection(selection))
			from.commands.focus(null, { scrollIntoView: false })
			scrollLineTo(from.view, selection.from, top)
			return
		}
		// The code can't show a picture not in the page yet, and putting it back would lose its place.
		const { isBusy, hasFailed } = from.storage.pictureUploads
		if (isBusy() || hasFailed()) {
			notify({
				variant: 'info',
				message: isBusy()
					? 'Wait for the picture to finish uploading first.'
					: "A picture didn't upload: try it again or remove it first.",
			})
			return
		}
		// Writing the page's own HTML fails only by a bug, which the app's error handling shows
		// (start.ts).
		const top = lineOnScreen(from.view, from.state.selection.from)
		const { code: written, cursor } = await codeWithCursor(asCodeShows(from.state))
		// Another page opened meanwhile.
		if (editor.value !== from) return
		code.value = written
		pageCode.value = written
		codeOpens = { cursor, top }
		isCodeView.value = true
	}

	// The stored page at an address, for the view to open in a new editor; null if there's none.
	const fetchPage = (slug: string) => trpc.adminPages.getBySlug.query({ slug })

	// The page's writes. One the server refuses says why (config/queryClient.ts), except a content
	// save, whose refusal for a page saved elsewhere is a question instead (saveStored).
	const createPage = useMutation({
		mutationFn: (input: NewPage) => trpc.adminPages.create.mutate(input),
	})
	const saveContent = useMutation({
		mutationFn: (input: ContentSave) => trpc.adminPages.save.mutate(input),
		meta: { showsOwnError: true },
	})

	// Saves a stored page's content; false if it isn't saved, and the author has been told.
	const saveStored = async (open: OpenPage, pageId: number, contentJson: string) => {
		const outcome = await saveOver(open, {
			send: (order) => saveContent.mutateAsync({ pageId, contentJson, ...order }),
			versionNow: async () =>
				(await trpc.adminPages.getWithTags.query({ pageId }))?.version ?? null,
			question:
				'This page was saved somewhere else after you opened it. Save over that version with yours?',
		})
		if (outcome === 'gone') notify({ variant: 'danger', message: 'This page has been deleted' })
		if (outcome === 'not-over') {
			// The page at its own address, read-only, so the page isn't edited in a third place.
			const other = open.slug && router.resolve(pageLink(open.slug)).href
			open.closeNotSaved = notify({
				variant: 'warning',
				message: 'Not saved. Your edits are still here.',
				duration: 0,
				action: other
					? {
							label: 'Open the other version',
							onClick: () => window.open(other, '_blank'),
						}
					: undefined,
			})
		}
		return outcome === 'saved'
	}

	/** The save under way for the page open, its name question included, or null: leaving waits for it. */
	const saveUnderWay = () => page.value?.saving ?? null

	// A page given an address by its first save shows it, unless a Back or Forward the editor took
	// back is still landing: the address would take the place in the history of the page it went
	// to. It shows at the next save instead. The save ends once it shows, so a move waiting for
	// the save can't cancel it.
	const showAddress = async ({ slug }: OpenPage) => {
		const shown = router.currentRoute.value
		if (!slug || slugOfParts(shown.params['slug']) === slug) return
		if (router.options.history.location !== shown.fullPath) return
		await router.replace(editorPageLink(slug))
	}

	const save = async () => {
		const open = page.value
		if (!open) return
		open.closeNotSaved?.()
		open.closeNotSaved = null
		const run = saveNow(open)
		open.saving = run
		try {
			await run
		} finally {
			if (open.saving === run) open.saving = null
		}
	}

	// Saves the page open. If another opens while it saves (the address moved on), the save still
	// finishes, into the page it started on, which is no longer on screen.
	const saveNow = async (open: OpenPage) => {
		// A picture on its way is in what's saved; one that fails leaves the rest to be saved.
		if (open.editor.storage.pictureUploads.isBusy()) {
			open.saveStatus = 'waiting'
			await open.editor.storage.pictureUploads.settled()
			open.saveStatus = 'idle'
			// Left meanwhile, with its editor.
			if (open.editor.isDestroyed) return
		}
		// What's saved is the page, with the code view's changes in it.
		const problem = isCodeView.value ? applyCode() : null
		if (problem) {
			codeProblem(`Not saved: ${problem}`)
			return
		}
		// The page as it's sent: what's typed while it saves stays unsaved.
		const doc = open.editor.state.doc
		const contentJson = JSON.stringify(
			contentToSave(withDataAsText(new Transform(doc)).doc.toJSON()),
		)
		try {
			if (open.pageId !== null) {
				open.saveStatus = 'saving'
				if (!(await saveStored(open, open.pageId, contentJson))) {
					open.saveStatus = 'idle'
					return
				}
			} else {
				let name = open.name?.trim() || null
				if (!name) {
					name = await showPrompt('Page name')
					if (name === null) return
				}
				// Saving once it has a name, not while it's asked.
				open.saveStatus = 'saving'
				// Made with its collection, in one write. With no answer it may have been made: Save
				// again saves that page, with this name, not asked again.
				const made = await createPage
					.mutateAsync({
						name,
						contentJson,
						tagIds: open.autoTag === null ? undefined : [open.autoTag],
						frameId: open.frameId ?? undefined,
						savedFrom: open.savedFrom,
						newVersion: nextVersion(open, 0),
					})
					.catch((error: unknown) => {
						if (noAnswer(error)) open.name = name
						throw error
					})
				if (!made?.pageId) throw new Error('Failed to create page: no ID returned')
				open.pageId = made.pageId
				open.slug = made.slug
				open.name = name
				open.savedName = name
				open.version = made.version
			}
			open.savedDoc = doc
			// A frame is in none of its own, so the server lets go of the one it chose; and it may be the
			// site's default, which this tab shows its pages in.
			if (isFrame.value) {
				open.frameId = null
				void rereadDefaultFrame(queryClient)
			}
			if (page.value === open) await showAddress(open)
			// Save's own "Saved" says so (EditorTopBar).
			open.saveStatus = 'idle'
		} catch (error) {
			open.saveStatus = 'error'
			setTimeout(() => {
				if (open.saveStatus === 'error') open.saveStatus = 'idle'
			}, 5000)
			// Once: a refused write other than a content save has said why already.
			notifyError(error)
		}
	}

	const rename = useMutation({
		mutationFn: (input: { pageId: number; name: string }) =>
			trpc.adminPages.update.mutate(input),
	})

	// A new name shows at once; a page not saved yet keeps it for its first save. If the server
	// refuses it while it still shows, the name the server has comes back.
	const renamePage = (newName: string) => {
		const open = page.value
		const name = newName.trim()
		if (!open || !name) return
		open.name = name
		if (open.pageId === null) return
		void rename.mutateAsync({ pageId: open.pageId, name }).then(
			() => {
				open.savedName = name
			},
			() => {
				if (open.name === name) open.name = open.savedName
			},
		)
	}

	// Whether the page on screen is a page frame, as it's written now: it holds the place for a page.
	const isFrame = computed(() => {
		let found = false
		page.value?.doc.descendants((node) => {
			found ||= node.type.name === FRAME_PAGE_ID
			return !found && !node.isTextblock
		})
		return found
	})

	const setFrame = useMutation({
		mutationFn: (input: { pageId: number; frameId: number | null }) =>
			trpc.adminPages.setFrame.mutate(input),
	})

	// The page frame it's shown in, or the default (null): stored at once, as a new name is, or with a
	// new page's first save.
	const chooseFrame = (frameId: number | null) => {
		const open = page.value
		if (!open) return
		const before = open.frameId
		open.frameId = frameId
		if (open.pageId === null) return
		void setFrame.mutateAsync({ pageId: open.pageId, frameId }).catch(() => {
			if (open.frameId === frameId) open.frameId = before
		})
	}

	/**
	 * Whether the page on screen has edits Save would keep: whoever edits could save, and it differs
	 * from how it opened or was last saved (undoing back to that is no edit), or the code view holds
	 * code not yet put into it, or a new page has a name, which only its first save keeps. Leaving
	 * asks first, and the top bar says so.
	 */
	const hasUnsavedChanges = computed(() => {
		const open = page.value
		if (!open || !couldSave.value) return false
		return (
			!open.doc.eq(open.savedDoc)
			|| (open.pageId === null && open.name !== null)
			|| (isCodeView.value && code.value !== pageCode.value)
			|| open.editor.storage.pictureUploads.isBusy()
			|| open.editor.storage.pictureUploads.hasFailed()
		)
	})

	return {
		page,
		editor,
		openPage,
		closePage,
		isCodeView,
		toggleCodeView,
		codeViewOpened,
		formatCode,
		code,
		pageCode,
		couldSave,
		fetchPage,
		save,
		saveUnderWay,
		hasUnsavedChanges,
		renamePage,
		isFrame,
		chooseFrame,
	}
})
