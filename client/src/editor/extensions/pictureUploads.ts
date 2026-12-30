import PictureOnItsWay from '#/components/editor/PictureOnItsWay.vue'
import { filesIn, takeFilesDropped } from '#/pictures/filesDropped'
import type { ShrunkPicture } from '#/pictures/messages'
import { pictureSizeAt } from '#/pictures/pictureSize'
import { PictureRefused, shrinkPicture } from '#/pictures/shrink'
import { sendPicture } from '#/pictures/upload'
import { errorMessage, logProblem } from '#/services/errors'
import type { Picture } from '#/services/pictures'
import { notify } from '#/services/toast'
import { uploadAddress } from '@sitefreq/shared/uploads'
import type { Command, Editor } from '@tiptap/core'
import { Fragment, Slice } from '@tiptap/pm/model'
import {
	NodeSelection,
	Plugin,
	PluginKey,
	type Selection,
	type Transaction,
} from '@tiptap/pm/state'
import { dropPoint } from '@tiptap/pm/transform'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import { Extension, VueRenderer } from '@tiptap/vue-3'
import { computed, shallowReactive, shallowRef, type ShallowRef } from 'vue'

// Pictures on their way to the page (docs/editor.md, "Adding a picture"). Each one's place is drawn
// beside the page's blocks and isn't in it, so a page saved, undone or copied meanwhile has nothing
// unfinished in it. The picture is put in once it's stored.

/** Where a picture comes from: a file on the person's device, one uploaded before, or an address on
 * the web. */
export type PictureSource = { files: readonly File[] } | { uploaded: Picture } | { address: string }

/** What's said of a new picture. */
export interface PictureWords {
	description: string
	isDecoration: boolean
}

/** A place on the page waiting for its picture. */
export interface PicturePlace {
	readonly id: string
	/** When it was added, of all: several at one spot keep that order. */
	readonly order: number
	/** Takes the place of the picture after it, which keeps its description and its own look. */
	readonly replaces: boolean
	readonly words: PictureWords
	step: 'shrinking' | 'sending' | 'failed'
	/** How much has been sent, from 0 to 1. */
	sent: number
	/** What's shown of it meanwhile. */
	preview: string | null
	problem: string | null
	/** There's a picture to send again, as the sending failed and not the picture. */
	canRetry: boolean
}

interface Work {
	place: PicturePlace
	stop: AbortController
	/** It's in the page. */
	isPutIn?: true
	/** The file's name. */
	name: string
	/** What's sent, kept to be sent again. */
	shrunk?: ShrunkPicture
	/** Finishes when it's put in, fails or is taken away. */
	settled: PromiseWithResolvers<undefined>
}

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		pictureUploads: {
			/** Opens the toolbar's panel asking for a picture. */
			askForPicture: () => ReturnType
			/** Adds a picture after the cursor's block, or in place of it when it's empty. */
			addPicture: (source: PictureSource, words: PictureWords) => ReturnType
			/** Puts a picture in place of the one at pos. */
			replacePicture: (pos: number, source: PictureSource) => ReturnType
		}
	}
	interface Storage {
		pictureUploads: PictureUploadsStorage
	}
}

export interface PictureUploadsStorage {
	/** Whether a picture is on its way: an edit not saved yet. */
	isBusy: () => boolean
	/** Whether one couldn't be added and still waits to be tried again or taken away. */
	hasFailed: () => boolean
	/** Finishes once every picture on its way is in the page, or has failed. */
	settled: () => Promise<void>
	/** Asked for with no button pressed (`/image`): the toolbar's panel opens. */
	asking: ShallowRef<boolean>
}

const key = new PluginKey<DecorationSet>('pictureUploads')

/** A place and where its picture comes from: what's kept with its decoration. */
interface Added {
	picturePlace: PicturePlace
	source: { file: File } | Exclude<PictureSource, { files: unknown }>
}
type Change = { add: readonly Added[]; at: number } | { remove: string }

const addedIn = (decoration: Decoration): Added => decoration.spec
const placeOf = (decoration: Decoration) => addedIn(decoration).picturePlace.id

const NO_WORDS: PictureWords = { description: '', isDecoration: false }

export const PictureUploads = Extension.create<Record<string, never>, PictureUploadsStorage>({
	name: 'pictureUploads',
	// Its paste and drop come before the ones for text and blocks.
	priority: 1000,

	addStorage: () => ({
		isBusy: () => false,
		hasFailed: () => false,
		settled: () => Promise.resolve(),
		asking: shallowRef(false),
	}),

	addCommands() {
		const { storage } = this
		const adding =
			(add: readonly Added[], at: number): Command =>
			({ tr, dispatch }) => {
				if (add.length === 0) return false
				dispatch?.(tr.setMeta(key, { add, at } satisfies Change))
				return true
			}
		return {
			askForPicture: () => () => {
				storage.asking.value = true
				return true
			},
			addPicture: (source, words) => (props) =>
				adding(placesFor(source, { words }), afterSelection(props.tr.selection))(props),
			replacePicture: (pos, source) => (props) =>
				props.tr.doc.nodeAt(pos)?.type.name === 'image'
				&& adding(placesFor(source, { replaces: true }).slice(0, 1), pos)(props),
		}
	},

	addProseMirrorPlugins() {
		const { editor, storage } = this
		const all = shallowReactive(new Map<string, Work>())
		const busy = computed(() =>
			[...all.values()].filter(({ place }) => place.step !== 'failed'),
		)
		storage.isBusy = () => busy.value.length > 0
		storage.hasFailed = () => all.size > busy.value.length
		storage.settled = async () => {
			while (busy.value.length > 0)
				await Promise.all(busy.value.map((work) => work.settled.promise))
		}

		const start = ({ picturePlace: place, source }: Added) => {
			const work: Work = {
				place,
				stop: new AbortController(),
				name: 'picture',
				settled: Promise.withResolvers<undefined>(),
			}
			all.set(place.id, work)
			if ('file' in source) void send(editor, work, source.file)
			else if ('uploaded' in source) void useUploaded(editor, work, source.uploaded)
			else void useAddress(editor, work, source.address)
		}
		const forget = (work: Work) => {
			work.stop.abort()
			if (work.place.preview) URL.revokeObjectURL(work.place.preview)
			all.delete(work.place.id)
			work.settled.resolve(undefined)
		}

		// The box for a place, a Vue component beside the blocks. Kept by what was drawn, not by the
		// place: ProseMirror can draw one again before it's done with the last.
		const boxes = new Map<Node, VueRenderer>()
		const draw = (place: PicturePlace) => () => {
			const box = new VueRenderer(PictureOnItsWay, {
				editor,
				props: {
					place,
					onRetry: () => {
						const work = all.get(place.id)
						if (work) void send(editor, work)
					},
					onRemove: () => {
						const work = all.get(place.id)
						if (work) forget(work)
						remove(editor, place)
						editor.commands.focus()
					},
				},
			})
			const { element } = box
			if (!(element instanceof HTMLElement)) throw new Error("A picture's box didn't draw")
			boxes.set(element, box)
			return element
		}
		const decorationAt = (at: number, added: Added) =>
			Decoration.widget(at, draw(added.picturePlace), {
				...added,
				key: added.picturePlace.id,
				side: 1,
				// Its buttons are its own.
				stopEvent: () => true,
				ignoreSelection: true,
				destroy: (element: Node) => {
					boxes.get(element)?.destroy()
					boxes.delete(element)
				},
			})

		// Where each place is after a change. Of several at one spot, a picture put in goes after the
		// ones added before it and ahead of the ones after, whichever arrives first.
		const moved = (tr: Transaction, before: DecorationSet, change: Change | undefined) => {
			const putIn =
				change && 'remove' in change
					? before.find().find((one) => placeOf(one) === change.remove)
					: undefined
			const putInOrder = putIn && addedIn(putIn).picturePlace.order
			return DecorationSet.create(
				tr.doc,
				before.find().flatMap((one) => {
					const added = addedIn(one)
					const { order, replaces } = added.picturePlace
					const isAfter = putInOrder !== undefined && order > putInOrder
					const at = replaces
						? withItsPicture(tr, one.from)
						: betweenBlocks(tr, one.from, isAfter ? 1 : -1)
					return at === null ? [] : [decorationAt(at, added)]
				}),
			)
		}

		const addFiles = (view: EditorView, files: readonly File[], at: number) =>
			view.dispatch(
				view.state.tr.setMeta(key, { add: placesFor({ files }), at } satisfies Change),
			)

		return [
			new Plugin<DecorationSet>({
				key,
				state: {
					init: () => DecorationSet.empty,
					apply(tr, before) {
						const change: Change | undefined = tr.getMeta(key)
						const places = tr.docChanged ? moved(tr, before, change) : before
						if (!change) return places
						if ('remove' in change)
							return places.remove(
								places.find().filter((one) => placeOf(one) === change.remove),
							)
						const { add, at } = change
						return places.add(
							tr.doc,
							add.map((added) => decorationAt(at, added)),
						)
					},
				},
				props: {
					decorations: (state) => key.getState(state),
					// Before ProseMirror reads what's pasted or dropped, which it would say was lost.
					handleDOMEvents: {
						paste(view, event) {
							const files = filesIn(event.clipboardData)
							if (files.length === 0) return false
							event.preventDefault()
							addFiles(view, files, afterSelection(view.state.selection))
							return true
						},
						drop(view, event) {
							// One already on the page, moved.
							if (view.dragging) return false
							const files = filesIn(event.dataTransfer)
							const at = view.posAtCoords({ left: event.clientX, top: event.clientY })
							const { image } = view.state.schema.nodes
							if (files.length === 0 || !at || !image) return false
							event.preventDefault()
							const picture = new Slice(Fragment.from(image.create()), 0, 0)
							addFiles(
								view,
								files,
								dropPoint(view.state.doc, at.pos, picture) ?? at.pos,
							)
							return true
						},
					},
				},
				view: () => {
					// A file let go beside the page.
					const stopTaking = takeFilesDropped()
					return {
						// The places on the page say what's under way: work starts with a new one, and stops
						// with one gone.
						update(view) {
							const places = key.getState(view.state)?.find() ?? []
							for (const place of places)
								if (!all.has(placeOf(place))) start(addedIn(place))
							const there = new Set(places.map(placeOf))
							for (const work of all.values()) {
								if (there.has(work.place.id)) continue
								const wasOnItsWay = work.place.step !== 'failed' && !work.isPutIn
								forget(work)
								if (wasOnItsWay)
									notify({
										variant: 'info',
										message:
											'The picture stopped uploading, as the place it was going to was moved or deleted.',
									})
							}
						},
						destroy() {
							stopTaking()
							for (const work of all.values()) forget(work)
						},
					}
				},
			}),
		]
	},
})

// A place that replaces a picture is wherever that picture is, and goes with it.
const withItsPicture = ({ mapping }: Transaction, at: number) => {
	const { pos, deletedAfter } = mapping.mapResult(at, 1)
	return deletedAfter ? null : pos
}

// A place between two blocks goes only when what's deleted takes in both its sides. Two joined into
// one (Backspace at the start of the second) leave nothing between them, though each is still partly
// there: it goes after the block they made. Only a block with an inside can say so: with none beside
// it, its place was in a cell, an item or a quote that has gone.
const betweenBlocks = ({ mapping, before, doc }: Transaction, at: number, side: 1 | -1) => {
	const { pos, deletedAcross } = mapping.mapResult(at, side)
	if (!deletedAcross) return pos
	const { nodeBefore, nodeAfter } = before.resolve(at)
	const insides = [
		nodeBefore && !nodeBefore.isLeaf ? mapping.mapResult(at - 1, -1) : null,
		nodeAfter && !nodeAfter.isLeaf ? mapping.mapResult(at + 1, 1) : null,
	]
	const kept = insides.find((inside) => inside && !inside.deleted)
	return kept ? doc.resolve(kept.pos).after() : null
}

// After the block selected, or the one the cursor is in.
const afterSelection = (selection: Selection) => {
	if (selection instanceof NodeSelection && selection.node.isBlock) return selection.to
	const { $from } = selection
	return $from.depth === 0 ? $from.pos : $from.after()
}

let placesAdded = 0
const newPlace = (replaces: boolean, words: PictureWords): PicturePlace =>
	shallowReactive<PicturePlace>({
		id: crypto.randomUUID(),
		order: placesAdded++,
		replaces,
		words,
		step: 'shrinking',
		sent: 0,
		preview: null,
		problem: null,
		canRetry: false,
	})

// A place for each picture. What was said is of the first; that they're decoration, of them all.
const placesFor = (source: PictureSource, { replaces = false, words = NO_WORDS } = {}): Added[] =>
	'files' in source
		? source.files.map((file, i) => ({
				picturePlace: newPlace(replaces, i === 0 ? words : { ...words, description: '' }),
				source: { file },
			}))
		: [{ picturePlace: newPlace(replaces, words), source }]

const findPlace = (editor: Editor, { id }: PicturePlace) =>
	key
		.getState(editor.state)
		?.find()
		.find((one) => placeOf(one) === id)?.from

const remove = (editor: Editor, { id }: PicturePlace) =>
	editor.view.dispatch(editor.state.tr.setMeta(key, { remove: id } satisfies Change))

function fail(work: Work, error: unknown) {
	if (work.stop.signal.aborted) return
	const { place, settled } = work
	if (!(error instanceof PictureRefused)) logProblem(error)
	place.problem = error instanceof PictureRefused ? error.message : errorMessage(error)
	place.canRetry = work.shrunk !== undefined
	place.step = 'failed'
	settled.resolve(undefined)
	work.settled = Promise.withResolvers<undefined>()
}

// Makes a file smaller, sends it, and puts it in; with no file, sends the last one again.
async function send(editor: Editor, work: Work, file?: File) {
	const { place, stop } = work
	place.problem = null
	place.sent = 0
	try {
		if (file) {
			place.step = 'shrinking'
			work.name = file.name || work.name
			place.preview = URL.createObjectURL(file)
			work.shrunk = await shrinkPicture(file, stop.signal)
		}
		if (!work.shrunk) throw new Error('There is no picture to send again')
		const { shrunk } = work
		place.step = 'sending'
		const { pictureId, width, height } = await sendPicture(shrunk, {
			name: work.name,
			// Offered the next time it's used.
			description: place.words.isDecoration ? '' : place.words.description,
			signal: stop.signal,
			onSent: (sent) => (place.sent = sent),
		})
		if (stop.signal.aborted) return
		putIn(editor, work, { src: uploadAddress(pictureId), width, height })
	} catch (error) {
		fail(work, error)
	}
}

// One uploaded before: here already, with its own description unless another was given.
async function useUploaded(editor: Editor, work: Work, picture: Picture) {
	const { words } = work.place
	const description = words.description.trim() || picture.description
	// The change that added its place finishes first.
	await Promise.resolve()
	const { pictureId, width, height } = picture
	putIn(editor, work, { src: uploadAddress(pictureId), width, height }, { ...words, description })
}

// A picture somewhere on the web: used from there, with its size if it says one.
async function useAddress(editor: Editor, work: Work, address: string) {
	const size = await pictureSizeAt(address)
	if (work.stop.signal.aborted) return
	putIn(editor, work, { src: address, ...size })
}

function putIn(
	editor: Editor,
	work: Work,
	picture: { src: string; width?: number; height?: number },
	{ description, isDecoration }: PictureWords = work.place.words,
) {
	const { place } = work
	const at = findPlace(editor, place)
	const { image } = editor.schema.nodes
	if (at === undefined || !image) return
	const { tr } = editor.state
	const { src, width = null, height = null } = picture
	if (place.replaces && tr.doc.nodeAt(at)?.type === image)
		for (const [name, value] of Object.entries({ src, width, height }))
			tr.setNodeAttribute(at, name, value)
	else {
		const alt = isDecoration ? '' : description.trim() || null
		tr.insert(at, image.create({ src, alt, width, height }))
		// The empty line it was asked from, still waiting: the picture takes its place, selected, with
		// its tools at hand.
		const { $from, empty } = editor.state.selection
		if (
			empty
			&& $from.parent.isTextblock
			&& $from.parent.content.size === 0
			&& $from.after() === at
			// A list item keeps its first line.
			&& $from.node(-1).canReplace($from.index(-1), $from.indexAfter(-1))
		) {
			tr.delete($from.before(), $from.after())
			tr.setSelection(NodeSelection.create(tr.doc, $from.before()))
		}
	}
	work.isPutIn = true
	editor.view.dispatch(tr.setMeta(key, { remove: place.id } satisfies Change))
}
