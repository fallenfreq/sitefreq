import { ICON_TAG } from '#/editor/extensions/iconExtension'
import { problemSeen, sendReport } from '#/problemReports/sendReport'
import { logProblem } from '#/services/errors'
import { notify } from '#/services/toast'
import { cantKeep, type Lost } from '#/utils/editor/cantKeep'
import { DOMParser, type ParseOptions, type Schema, type Slice } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import { Extension } from '@tiptap/vue-3'

// A paste or drop from another page or app says what the page couldn't keep, once it's in
// (docs/editor.md, "A paste says what it lost"): the code view's check, read beside ProseMirror's
// own reading of the clipboard.

// What a copy carries for the program reading it, not the author's: left out of the notice. Each
// entry is what it leaves out, and whose it is.
const addedByClipboard: ((lost: Lost) => boolean)[] = [
	// ProseMirror's, on every copy from this page: how many blocks the copy cut into.
	({ attribute }) => attribute === 'data-pm-slice',
	// In a copy of a page the browser made itself (all of it selected): ProseMirror's, on a picture or
	// an icon and beside an icon at a line's start, and what a page draws: whether it's translated (on
	// the page, an icon and code), and an icon's name for a screen reader.
	({ about }) => about instanceof Element && about.matches('img.ProseMirror-separator'),
	({ attribute }) =>
		attribute === 'contenteditable' || attribute === 'draggable' || attribute === 'translate',
	({ about, attribute }) =>
		(attribute === 'aria-hidden' || attribute === 'role')
		&& about instanceof Element
		&& about.matches(ICON_TAG),
	// Windows', around every copy.
	({ about }) => about instanceof Comment && /^(Start|End)Fragment$/.test(about.data),
	// A whole document's header, as Word and others put a copy on the clipboard, wherever it is:
	// read into the page, it's a header no more. ProseMirror passes over these, having written a
	// `<style>`'s rules into each element's style, which the check judges.
	({ about, attribute }) =>
		about instanceof Element
		&& attribute === undefined
		&& ['meta', 'title', 'style', 'link'].includes(about.localName),
]

/**
 * ProseMirror's reader for a paste or drop, the check reading a copy of what it's given beside it.
 * ProseMirror's reading always goes in. The check's, made again in the page's schema, must equal
 * it for what the check found to be noted: then it's what went in. Otherwise, or if the check
 * fails, nothing's noted and the console says why.
 */
class PasteReader extends DOMParser {
	// Set once; a check of the notice swaps it for one that reads differently, or fails.
	check = cantKeep
	readonly noted: (lost: Lost[]) => void

	constructor(schema: Schema, noted: (lost: Lost[]) => void) {
		super(schema, DOMParser.fromSchema(schema).rules)
		this.noted = noted
	}

	override parseSlice(dom: Node, options: ParseOptions = {}): Slice {
		const slice = super.parseSlice(dom, options)
		try {
			const copy = dom.cloneNode(true)
			if (!(copy instanceof Element)) return slice
			const { lost, read } = this.check(this.schema, copy, options)
			if (read.eq(slice))
				this.noted(lost.filter((one) => !addedByClipboard.some((added) => added(one))))
			else {
				const differently =
					"The paste notice's check read a paste differently, so said nothing"
				// The two readings in the console only: they hold the paste, which a report never does.
				console.warn(
					`${differently}. ProseMirror: ${JSON.stringify(slice.toJSON())} The check: ${JSON.stringify(read.toJSON())}`,
				)
				sendReport(differently, problemSeen(new Error(differently)))
			}
		} catch (error) {
			logProblem(error, "The paste notice's check failed, so says nothing")
		}
		return slice
	}
}

// What the page couldn't keep, said: the first thing, and how many more.
const say = (lost: Lost[]) => {
	const [first] = lost
	if (!first) return
	const more = lost.length - 1
	notify({
		variant: 'info',
		message: `This paste lost ${first.what}${more ? ` (and ${more} more)` : ''}.`,
	})
}

/**
 * What a paste or drop reads is noted, and decided by what follows. A change marked as a paste or
 * drop (`uiEvent`), as ProseMirror's own and copyAndPaste.ts mark theirs, says it, even one that
 * changes nothing (all of it lost: a picture written into its address). A change to the page
 * marked otherwise clears it unsaid: a handler put in something else (a VS Code copy made a code
 * block, a table pasted into a cell or anything over selected cells, prosemirror-tables). One that
 * changes nothing and isn't marked doesn't count (the focus given before a drop goes in, a link
 * Link's handler couldn't make). Once the work it was read in is done, it's decided anyway: from a
 * drop, said, as ProseMirror stops a drop that would change nothing; else cleared, as a handler
 * took the paste and changed nothing (a web address over that same link). So nothing read
 * outlives the work it was read in.
 */
export const PasteNotice = Extension.create<Record<string, never>, { read: Lost[] | null }>({
	name: 'pasteNotice',
	addStorage: () => ({ read: null }),

	addProseMirrorPlugins() {
		const { storage } = this
		// ProseMirror reads a drop within its event; a paste can be read a moment after its own, from
		// a box the browser pasted into (a screenshot). A drop handler taking a drop from outside
		// must mark its change: one that changed nothing would leave what was read to be said.
		let dropping = false
		const noted = (lost: Lost[]) => {
			storage.read = lost
			const fromDrop = dropping
			queueMicrotask(() => {
				if (storage.read !== lost) return
				storage.read = null
				if (fromDrop) say(lost)
			})
		}
		return [
			new Plugin({
				props: {
					clipboardParser: new PasteReader(this.editor.schema, noted),
					handleDOMEvents: {
						drop: () => {
							dropping = true
							queueMicrotask(() => {
								dropping = false
							})
							return false
						},
					},
				},
			}),
		]
	},

	onTransaction({ transaction }) {
		const { read } = this.storage
		const uiEvent: unknown = transaction.getMeta('uiEvent')
		const marked = uiEvent === 'paste' || uiEvent === 'drop'
		// The page itself compared: a change can record steps that leave it as it was (Link's
		// handler, failing to make a link over inline code).
		if (!read || (!marked && transaction.before.eq(transaction.doc))) return
		this.storage.read = null
		if (marked) say(read)
	},
})
