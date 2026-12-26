import { findParentNode, getNodeType, isList, type RawCommands } from '@tiptap/core'
import { Fragment, type NodeType, type Node as ProseMirrorNode } from '@tiptap/pm/model'
import { NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state'
import { canJoin } from '@tiptap/pm/transform'
import { convertListItems } from './convertListItems'

/**
 * Normalise a list type attribute for comparison.
 * Treats null, undefined, and "1" as equivalent (the default numeric type).
 */
function normalizeListType(type: string | null | undefined): string | null {
	return !type || type === '1' ? null : type
}

/**
 * Check if two list type attributes are compatible for joining.
 * Lists can only join when they have the same type (both default, or both the same non-default type).
 */
function areListTypesCompatible(
	typeA: string | null | undefined,
	typeB: string | null | undefined,
): boolean {
	return normalizeListType(typeA) === normalizeListType(typeB)
}

const joinListBackwards = (tr: Transaction, listType: NodeType): boolean => {
	const list = findParentNode((node) => node.type === listType)(tr.selection)

	if (!list) return true

	const before = tr.doc.resolve(Math.max(0, list.pos - 1)).before(list.depth)

	if (before === undefined) return true

	const nodeBefore = tr.doc.nodeAt(before)
	const canJoinBackwards = list.node.type === nodeBefore?.type && canJoin(tr.doc, list.pos)

	if (!canJoinBackwards) return true

	// Don't join if the type attributes are incompatible
	// (e.g. a default-type list should not merge with a type="a" list)
	if (!areListTypesCompatible(list.node.attrs['type'], nodeBefore?.attrs['type'])) return true

	tr.join(list.pos)

	return true
}

/** Finds a descendant node's position relative to its root node. */
function findNodePosition(root: ProseMirrorNode, target: ProseMirrorNode): number | null {
	let targetPos: number | null = null

	root.descendants((node, pos) => {
		if (node !== target) return true

		targetPos = pos

		return false
	})

	return targetPos
}

function createInnerSelectionForWholeDocList(tr: Transaction) {
	const doc = tr.doc
	const list = doc.firstChild

	if (!list) return null

	// Move the root AllSelection into the list so liftListItem can operate
	// while preserving a valid text selection.
	const $start = doc.resolve(1)
	const $end = doc.resolve(list.nodeSize - 1)

	return TextSelection.between($start, $end)
}

// A list changing type keeps its own settings and doesn't join a list beside it, whose settings, or
// its own, would go; lines made into a list join only the list above them, as the `- ` shortcut
// does. TipTap's gave the list the new type's defaults and joined lists on both sides.
export const toggleList: RawCommands['toggleList'] =
	(listTypeOrName, itemTypeOrName, keepMarks, attributes = {}) =>
	({ editor, tr, state, dispatch, chain, commands, can }) => {
		const { extensions, splittableMarks } = editor.extensionManager
		const listType = getNodeType(listTypeOrName, state.schema)
		const itemType = getNodeType(itemTypeOrName, state.schema)
		const { selection, storedMarks } = state
		const { $from, $to } = selection
		const range = $from.blockRange($to)

		const marks = storedMarks || (selection.$to.parentOffset && selection.$from.marks())

		// A list selected as a whole changes as it does with all its text selected, then is
		// selected again; changed to its own kind, no list stays, and its text stays selected.
		if (selection instanceof NodeSelection && isList(selection.node.type.name, extensions))
			return chain()
				.command(({ tr: trx }) => {
					trx.setSelection(
						TextSelection.between(
							trx.doc.resolve(selection.from + 1),
							trx.doc.resolve(selection.to - 1),
						),
					)
					return true
				})
				.toggleList(listType, itemType, keepMarks, attributes)
				.command(({ tr: trx }) => {
					const list = trx.doc.nodeAt(selection.from)
					if (list && isList(list.type.name, extensions))
						trx.setSelection(NodeSelection.create(trx.doc, selection.from))
					return true
				})
				.run()

		if (!range) return false

		const parentList = findParentNode((node) => isList(node.type.name, extensions))(selection)

		// Treat a sole top-level list selected with Ctrl/Cmd+A as the active list,
		// since findParentNode cannot detect it from the document root.
		const isAllSelection = selection.from === 0 && selection.to === state.doc.content.size
		const topLevelNodes = state.doc.content.content
		const soleTopLevelNode = topLevelNodes.length === 1 ? topLevelNodes[0] : null
		const allSelectionList =
			isAllSelection && soleTopLevelNode && isList(soleTopLevelNode.type.name, extensions)
				? { node: soleTopLevelNode, pos: 0, depth: 0 }
				: null

		const currentList = parentList ?? allSelectionList

		const isInsideExistingList =
			!!parentList && range.depth >= 1 && range.depth - parentList.depth <= 1

		const hasWholeDocSelectedList = !!allSelectionList
		if ((isInsideExistingList || hasWholeDocSelectedList) && currentList) {
			// remove list
			if (currentList.node.type === listType) {
				if (isAllSelection && hasWholeDocSelectedList)
					return chain()
						.command(({ tr: trx, dispatch: disp }) => {
							// Move the root AllSelection into the list before lifting it.
							const nextSelection = createInnerSelectionForWholeDocList(trx)

							if (!nextSelection) return false

							trx.setSelection(nextSelection)

							if (disp) disp(trx)

							return true
						})
						.liftListItem(itemType)
						.run()

				return commands.liftListItem(itemType)
			}

			// change list type: same item type (e.g., bulletList to orderedList)
			if (
				isList(currentList.node.type.name, extensions)
				&& listType.validContent(currentList.node.content)
			)
				return chain()
					.command(() => {
						tr.setNodeMarkup(currentList.pos, listType, {
							...currentList.node.attrs,
							...attributes,
						})

						return true
					})
					.run()

			// change list type: cross-item-type conversion
			// Handles cases like bulletList(listItem) to taskList(taskItem)
			// where the list item type differs between source and target lists.
			if (isList(currentList.node.type.name, extensions)) {
				const currentItemType = currentList.node.firstChild?.type

				if (currentItemType && currentItemType !== itemType) {
					const convertedItems = convertListItems(currentList.node, {
						listType,
						itemType,
						isListNode: (node) => isList(node.type.name, extensions),
					})

					const convertedContent = convertedItems ? Fragment.from(convertedItems) : null

					if (!convertedContent || !listType.validContent(convertedContent)) return false

					return chain()
						.command(() => {
							const { $anchor, $head } = tr.selection
							const anchorParent = $anchor.parent
							const headParent = $head.parent
							const anchorOffset = $anchor.parentOffset
							const headOffset = $head.parentOffset
							let newList: ProseMirrorNode

							try {
								newList = listType.create(
									{ ...currentList.node.attrs, ...attributes },
									convertedContent,
								)
							} catch {
								return false
							}

							tr.replaceWith(
								currentList.pos,
								currentList.pos + currentList.node.nodeSize,
								newList,
							)

							if (anchorParent.inlineContent && headParent.inlineContent) {
								const anchorParentPos = findNodePosition(newList, anchorParent)
								const headParentPos = findNodePosition(newList, headParent)

								if (anchorParentPos !== null && headParentPos !== null) {
									const anchor =
										currentList.pos + anchorParentPos + 2 + anchorOffset
									const head = currentList.pos + headParentPos + 2 + headOffset

									tr.setSelection(TextSelection.create(tr.doc, anchor, head))
								}
							}

							return true
						})
						.run()
				}
			}
		}

		if (!keepMarks || !marks || !dispatch)
			return (
				chain()
					// try to convert node to default node if needed
					.command(() => {
						if (can().wrapInList(listType, attributes)) return true

						return commands.clearNodes()
					})
					.wrapInList(listType, attributes)
					.command(() => joinListBackwards(tr, listType))
					.run()
			)

		return (
			chain()
				// try to convert node to default node if needed
				.command(() => {
					const canWrapInList = can().wrapInList(listType, attributes)

					const filteredMarks = marks.filter((mark) =>
						splittableMarks.includes(mark.type.name),
					)

					tr.ensureMarks(filteredMarks)

					if (canWrapInList) return true

					return commands.clearNodes()
				})
				.wrapInList(listType, attributes)
				.command(() => joinListBackwards(tr, listType))
				.run()
		)
	}
