// TipTap's helpers that convert a list's items to another list's (toggleList, as from bullets to
// tasks). Not exported by TipTap, so copied.
import { Fragment, type Attrs, type NodeType, type Node as ProseMirrorNode } from '@tiptap/pm/model'

interface ListConversionContext {
	listType: NodeType
	itemType: NodeType
	isListNode: (node: ProseMirrorNode) => boolean
}

interface ListItemConversionState {
	items: ProseMirrorNode[]
	pendingContent: ProseMirrorNode[]
	// The settings for the next item made: the source item's for the first, none after.
	attrs: Attrs | null
}

type ConvertListItems = (
	sourceList: ProseMirrorNode,
	context: ListConversionContext,
) => ProseMirrorNode[] | null

/** Creates a node when its content and required attributes are valid. */
function createNode(
	type: NodeType,
	content: Fragment,
	attrs?: Attrs | null,
): ProseMirrorNode | null {
	if (!type.validContent(content)) return null

	try {
		return type.create(attrs, content)
	} catch {
		return null
	}
}

/** Converts and appends the content accumulated for the current list item. */
function flushPendingContent(state: ListItemConversionState, itemType: NodeType): boolean {
	if (state.pendingContent.length === 0) return true

	const item = createNode(itemType, Fragment.from(state.pendingContent), state.attrs)

	if (!item) return false

	state.items.push(item)
	state.attrs = null
	state.pendingContent = []

	return true
}

/** Appends a content node to the current item or starts a new item when needed. */
function appendContentNode(
	node: ProseMirrorNode,
	state: ListItemConversionState,
	itemType: NodeType,
): boolean {
	if (itemType.validContent(Fragment.from([...state.pendingContent, node]))) {
		state.pendingContent.push(node)
		return true
	}

	if (!flushPendingContent(state, itemType) || !itemType.validContent(Fragment.from(node)))
		return false

	state.pendingContent.push(node)

	return true
}

/** Preserves a nested list when supported or flattens its converted items. */
function appendNestedList(
	sourceList: ProseMirrorNode,
	state: ListItemConversionState,
	context: ListConversionContext,
	convertListItems: ConvertListItems,
): boolean {
	// A list inside an item stays as it is when the new item can hold it: only the list changed
	// changes. TipTap's converted it too.
	if (context.itemType.validContent(Fragment.from([...state.pendingContent, sourceList]))) {
		state.pendingContent.push(sourceList)
		return true
	}

	const nestedItems = convertListItems(sourceList, context)

	if (!nestedItems) return false

	const nestedList = createNode(context.listType, Fragment.from(nestedItems), sourceList.attrs)

	if (!nestedList) return false

	if (context.itemType.validContent(Fragment.from([...state.pendingContent, nestedList]))) {
		state.pendingContent.push(nestedList)
		return true
	}

	if (!flushPendingContent(state, context.itemType)) return false

	state.items.push(...nestedItems)

	return true
}

/** Converts one source list item into one or more target list items. */
function convertListItem(
	sourceItem: ProseMirrorNode,
	context: ListConversionContext,
	convertListItems: ConvertListItems,
): ProseMirrorNode[] | null {
	// The item made first keeps the item's settings, its id too, so an item made in two has it
	// once. TipTap's made every item anew.
	const state: ListItemConversionState = {
		items: [],
		pendingContent: [],
		attrs: sourceItem.attrs,
	}

	for (let index = 0; index < sourceItem.childCount; index += 1) {
		const child = sourceItem.child(index)
		const appended = context.isListNode(child)
			? appendNestedList(child, state, context, convertListItems)
			: appendContentNode(child, state, context.itemType)

		if (!appended) return null
	}

	return flushPendingContent(state, context.itemType) ? state.items : null
}

/** Recursively converts all items in a source list to the target list schema. */
export function convertListItems(
	sourceList: ProseMirrorNode,
	context: ListConversionContext,
): ProseMirrorNode[] | null {
	const convertedItems: ProseMirrorNode[] = []

	for (let index = 0; index < sourceList.childCount; index += 1) {
		const items = convertListItem(sourceList.child(index), context, convertListItems)

		if (!items) return null

		convertedItems.push(...items)
	}

	return convertedItems
}
