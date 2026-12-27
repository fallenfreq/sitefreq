import { defaultBlockAt, getNodeType, getSplittedAttributes, type RawCommands } from '@tiptap/core'
import {
	Fragment,
	Node as ProseMirrorNode,
	Slice,
	type Attrs,
	type NodeType,
} from '@tiptap/pm/model'
import { EditorState, NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state'
import { canSplit, Transform } from '@tiptap/pm/transform'

// A block left as it is adds no step, so that typing after Enter undoes with it.
function setMarkupIfChanged(tr: Transaction, pos: number, type: NodeType, attrs: Attrs) {
	if (!tr.doc.nodeAt(pos)?.hasMarkup(type, type.create(attrs).attrs))
		tr.setNodeMarkup(pos, type, attrs)
}

function ensureMarks(state: EditorState, splittableMarks?: string[]) {
	const marks =
		state.storedMarks || (state.selection.$to.parentOffset && state.selection.$from.marks())

	if (marks) {
		const filteredMarks = marks.filter((mark) => splittableMarks?.includes(mark.type.name))

		state.tr.ensureMarks(filteredMarks)
	}
}

// Enter gives the new block what carries over (`keepOnSplit`) wherever it's pressed. TipTap's does
// only at the end of a block, and copies the whole block in the middle and at the start
// (ueberdosis/tiptap#4591).
export const splitBlock: RawCommands['splitBlock'] =
	({ keepMarks = true } = {}) =>
	({ tr, state, dispatch, editor }) => {
		const { selection, doc } = tr
		const { $from } = selection
		const extensionAttributes = editor.extensionManager.attributes
		const newAttributes = getSplittedAttributes(
			extensionAttributes,
			$from.node().type.name,
			$from.node().attrs,
		)

		if (selection instanceof NodeSelection && selection.node.isBlock) {
			if (!$from.parentOffset || !canSplit(doc, $from.pos)) return false

			if (dispatch) {
				if (keepMarks) ensureMarks(state, editor.extensionManager.splittableMarks)

				// The second half gets what carries over, as when text is split; TipTap's copied
				// the whole block.
				tr.split($from.pos, 1, [
					{ type: $from.parent.type, attrs: newAttributes },
				]).scrollIntoView()
			}

			return true
		}

		if (!$from.parent.isBlock) return false

		// Deleting the selection can restructure the document, so the split is checked against
		// the document as it will be after the deletion, on a scratch transaction: the shared one
		// is dispatched even when a command returns false.
		const deletedTr =
			selection instanceof TextSelection && !selection.empty
				? EditorState.create({ doc: tr.doc, selection }).tr.deleteSelection()
				: null
		const splitDoc = deletedTr ? deletedTr.doc : tr.doc
		const splitPos = deletedTr ? deletedTr.mapping.map($from.pos) : $from.pos

		// The block is read once the selection is deleted, as deleting it can remove the block it
		// started in; TipTap's read it before. At the start, the line with the text keeps
		// everything, and the empty line above is the new one.
		const $split = splitDoc.resolve(splitPos)
		const block = $split.parent
		const atEnd = $split.parentOffset === block.content.size
		const atStart = !atEnd && !$split.parentOffset
		const carried = getSplittedAttributes(extensionAttributes, block.type.name, block.attrs)
		const afterAttributes = atStart ? block.attrs : carried

		const deflt =
			$split.depth === 0
				? undefined
				: defaultBlockAt($split.node(-1).contentMatchAt($split.indexAfter(-1)))

		let types = atEnd && deflt ? [{ type: deflt, attrs: carried }] : undefined

		let can = canSplit(splitDoc, splitPos, 1, types)

		if (
			!types
			&& !can
			&& canSplit(splitDoc, splitPos, 1, deflt ? [{ type: deflt }] : undefined)
		) {
			can = true
			types = deflt ? [{ type: deflt, attrs: afterAttributes }] : undefined
		}

		if (dispatch) {
			if (can) {
				const mapFrom = tr.steps.length

				if (selection instanceof TextSelection) tr.deleteSelection()

				tr.split(
					tr.mapping.slice(mapFrom).map($from.pos),
					1,
					types || [{ type: block.type, attrs: afterAttributes }],
				)

				if (atStart) {
					const first = $split.before()
					const $first = tr.doc.resolve(first)
					const plain =
						deflt
						&& block.type !== deflt
						&& $split.node(-1).canReplaceWith($first.index(), $first.index() + 1, deflt)

					setMarkupIfChanged(tr, first, plain ? deflt : block.type, carried)
				}
			}

			if (keepMarks) ensureMarks(state, editor.extensionManager.splittableMarks)

			tr.scrollIntoView()
		}

		return can
	}

export const splitListItem: RawCommands['splitListItem'] =
	(typeOrName, overrideAttrs = {}) =>
	({ tr, state, dispatch, editor }) => {
		const type = getNodeType(typeOrName, state.schema)
		const { $from, $to } = state.selection
		const node = 'node' in state.selection ? state.selection.node : undefined

		if (
			(node instanceof ProseMirrorNode && node.isBlock)
			|| $from.depth < 2
			|| !$from.sameParent($to)
		)
			return false

		const grandParent = $from.node(-1)

		if (grandParent.type !== type) return false

		const extensionAttributes = editor.extensionManager.attributes

		if ($from.parent.content.size === 0 && $from.node(-1).childCount === $from.indexAfter(-1)) {
			// In an empty block. If this is a nested list, the wrapping list item should be split.
			// Otherwise, bail out and let the next command handle lifting.
			if (
				$from.depth === 2
				|| $from.node(-3).type !== type
				|| $from.index(-2) !== $from.node(-2).childCount - 1
			)
				return false

			if (dispatch) {
				let wrap = Fragment.empty
				const depthBefore = $from.index(-1) ? 1 : $from.index(-2) ? 2 : 3

				// A fragment holding empty copies of the structure from the outer list item to the
				// cursor's parent.
				for (let d = $from.depth - depthBefore; d >= $from.depth - 3; d -= 1)
					wrap = Fragment.from($from.node(d).copy(wrap))

				const depthAfter =
					$from.indexAfter(-1) < $from.node(-2).childCount
						? 1
						: $from.indexAfter(-2) < $from.node(-3).childCount
							? 2
							: 3

				// The item moves out a level with what it has, and its empty line keeps its own;
				// TipTap's made both anew. When the line has blocks above it in the item, they stay
				// in it, and the item out a level is new.
				const newNextTypeAttributes = { ...$from.node().attrs, ...overrideAttrs }
				const itemAttributes =
					depthBefore === 1
						? {
								...getSplittedAttributes(
									extensionAttributes,
									type.name,
									grandParent.attrs,
								),
								...overrideAttrs,
							}
						: grandParent.attrs
				const nextType =
					type.contentMatch.defaultType?.createAndFill(newNextTypeAttributes) || undefined

				wrap = wrap.append(
					Fragment.from(type.createAndFill(itemAttributes, nextType) || undefined),
				)

				const start = $from.before($from.depth - (depthBefore - 1))

				tr.replace(start, $from.after(-depthAfter), new Slice(wrap, 4 - depthBefore, 0))

				let sel = -1

				tr.doc.nodesBetween(start, tr.doc.content.size, (n, pos) => {
					if (sel > -1) return false

					if (n.isTextblock && n.content.size === 0) sel = pos + 1

					return undefined
				})

				if (sel > -1) tr.setSelection(TextSelection.near(tr.doc.resolve(sel)))

				tr.scrollIntoView()
			}

			return true
		}

		const nextType = $to.pos === $from.end() ? grandParent.contentMatchAt(0).defaultType : null

		const newTypeAttributes = {
			...getSplittedAttributes(extensionAttributes, grandParent.type.name, grandParent.attrs),
			...overrideAttrs,
		}
		const newNextTypeAttributes = {
			...getSplittedAttributes(
				extensionAttributes,
				$from.node().type.name,
				$from.node().attrs,
			),
			...overrideAttrs,
		}

		const splitsAtStartOfItem = $from.parentOffset === 0 && $from.index(-1) === 0
		// The block in the item splits as splitBlock does, not copied whole as TipTap's did: at
		// its start, the line with the text keeps everything.
		const splitsAtStartOfBlock = !nextType && $from.parentOffset === 0
		const itemStart = $from.before(-1)

		const trailingTypeAttributes = splitsAtStartOfItem ? grandParent.attrs : newTypeAttributes

		const types = [
			{ type, attrs: trailingTypeAttributes },
			nextType
				? { type: nextType, attrs: newNextTypeAttributes }
				: {
						type: $from.parent.type,
						attrs: splitsAtStartOfBlock ? $from.parent.attrs : newNextTypeAttributes,
					},
		]

		// Checked against the document as it will be after the deletion, as in splitBlock.
		const deletedTr =
			$from.pos === $to.pos ? null : new Transform(tr.doc).delete($from.pos, $to.pos)
		const splitDoc = deletedTr ? deletedTr.doc : tr.doc
		const splitPos = deletedTr ? deletedTr.mapping.map($from.pos) : $from.pos

		if (!canSplit(splitDoc, splitPos, 2)) return false

		if (dispatch) {
			const { selection, storedMarks } = state
			const { splittableMarks } = editor.extensionManager
			const marks = storedMarks || (selection.$to.parentOffset && selection.$from.marks())

			const mapFrom = tr.steps.length

			tr.delete($from.pos, $to.pos)
			tr.split(tr.mapping.slice(mapFrom).map($from.pos), 2, types).scrollIntoView()

			if (splitsAtStartOfItem) tr.setNodeMarkup(itemStart, undefined, newTypeAttributes)

			if (splitsAtStartOfBlock)
				setMarkupIfChanged(tr, $from.before(), $from.parent.type, newNextTypeAttributes)

			if (!marks || !dispatch) return true

			const filteredMarks = marks.filter((mark) => splittableMarks.includes(mark.type.name))

			tr.ensureMarks(filteredMarks)
		}

		return true
	}
