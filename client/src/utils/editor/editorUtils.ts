import { languages } from '#/config/editor/lowlight'
import { notify } from '#/services/toast'
import { isPrettierLanguage, prettifyCode } from '#/utils/codeFormatting'
import { getNodeAlias } from '#/utils/editor/nodeRegistry'
import { type Node as ProseMirrorNode, type ResolvedPos } from '@tiptap/pm/model'
import { NodeSelection } from '@tiptap/pm/state'
import { type EditorView } from '@tiptap/pm/view'
import { type Editor } from '@tiptap/vue-3'

// A position that is the "before" offset of an existing node in the document. Made by a cast
// where the position comes from such a node: a node selection, `$pos.before()`, the node
// beside a position, a child's offset, or a mapping that didn't delete it. Not TipTap's `NodePos`,
// which is a class.
declare const _nodePos: unique symbol
export type NodePosition = number & { readonly [_nodePos]: true }

// Overloaded so NodePosition callers get Node directly; plain number callers get Node | null.
function nodeAt(doc: ProseMirrorNode, pos: NodePosition): ProseMirrorNode
function nodeAt(doc: ProseMirrorNode, pos: number): ProseMirrorNode | null
function nodeAt(doc: ProseMirrorNode, pos: number): ProseMirrorNode | null {
	return doc.nodeAt(pos)
}

// A code language's name as people know it (`cpp` is C++); one the code blocks aren't coloured in,
// as written.
const languageName = (language: string): string => languages[language]?.name ?? language

function getExtensionOptions<T = any>(editor: Editor, name: string): T | undefined {
	return editor.extensionManager.extensions.find((ext) => ext.name === name)?.options as
		T | undefined
}

const prettifySelectedCode = async (editor: Editor) => {
	const { anchor } = editor.state.selection
	const resolvedPos = editor.state.doc.resolve(anchor)
	const startPosition = resolvedPos.start(resolvedPos.depth)
	const endPosition = resolvedPos.end(resolvedPos.depth)
	const textNode = editor.state.doc.nodeAt(startPosition)
	const selectedContent = textNode?.textContent || ''

	if (!selectedContent) {
		editor.chain().focus().setTextSelection(anchor).run()
		return
	}

	editor.commands.selectParentNode()
	const parentNode = editor.state.doc.nodeAt(editor.state.selection.from)
	// The language it's set to: none is plain text, and nothing is guessed.
	const language: string | null | undefined = parentNode?.attrs['language']
	let message = ''
	if (language === undefined) {
		message = `Formatting is only available in a ${getNodeAlias('codeBlock')}.`
	} else if (language === null) {
		message = `Set this ${getNodeAlias('codeBlock')}'s language to format it.`
	} else if (!isPrettierLanguage(language)) {
		message = `Formatting is not available for ${languageName(language)}.`
	}

	if (!language || !isPrettierLanguage(language)) {
		notify({
			duration: 10000,
			variant: 'warning',
			message,
		})
		return
	}

	try {
		const formattedContent = await prettifyCode(selectedContent, language)

		editor.commands.insertContentAt(
			{ from: startPosition, to: endPosition },
			{ type: 'text', text: formattedContent },
		)
	} catch (error) {
		notify({
			variant: 'danger',
			message:
				'Formatting error: ' + (error instanceof Error ? error.message : 'Unknown error'),
		})
	}
	editor.chain().focus().setTextSelection(anchor).run()
}

const isAbsent = (v: unknown) => v === null || v === undefined || v === ''

// Returns only attrs whose value differs from the schema default.
// null, undefined, and '' are all treated as "not set" — if the spec default is absent,
// any absent value is excluded regardless of exact form.
// Pass `required` to force-include one key regardless (used by code view for data-container etc.)
const filterNonDefaultAttrs = (
	attrs: Record<string, unknown>,
	specAttrs: Record<string, { default?: unknown }>,
	required?: string,
): Record<string, unknown> =>
	Object.fromEntries(
		Object.entries(attrs).filter(([key, value]) => {
			if (key === required) return true
			const def = specAttrs[key]?.default ?? null
			return isAbsent(def) ? !isAbsent(value) : value !== def
		}),
	)

// Returns the "before" positions of all siblings of the node at nodePos (including itself).
const getSiblingPositions = (doc: ProseMirrorNode, nodePos: NodePosition): NodePosition[] => {
	const $pos = doc.resolve(nodePos)
	const parentDepth = $pos.depth
	const parent = $pos.node(parentDepth)
	const parentStart = $pos.start(parentDepth)
	const positions: NodePosition[] = []
	parent.forEach((_, offset) => {
		positions.push((parentStart + offset) as NodePosition)
	})
	return positions
}

// Returns the "before" positions of all direct block children of the node at nodePos.
const getChildBlockPositions = (doc: ProseMirrorNode, nodePos: NodePosition): NodePosition[] => {
	const node = nodeAt(doc, nodePos)
	const contentStart = (nodePos + 1) as NodePosition
	const positions: NodePosition[] = []
	node.forEach((child, offset) => {
		if (child.isBlock) positions.push((contentStart + offset) as NodePosition)
	})
	return positions
}

// NodePosition from a node selection, or from a resolved position's ancestor.
const nodeSelectionPos = (selection: NodeSelection): NodePosition => selection.from as NodePosition
const resolvedNodePos = ($pos: ResolvedPos, depth: number): NodePosition =>
	$pos.before(depth) as NodePosition

// Returns true if all positions share the same parent (i.e. are siblings of each other).
const allAreSiblings = (doc: ProseMirrorNode, positions: NodePosition[]): boolean => {
	const [first, ...rest] = positions
	if (first === undefined) return true
	const siblingSet = new Set(getSiblingPositions(doc, first))
	return rest.every((pos) => siblingSet.has(pos))
}

// Resolves the nearest block at the given mouse/drag event coordinates.
// Returns the node's position, the node itself, and whether to insert before or after it.
// insertBefore is determined by: gap direction (nodeAfter → before, nodeBefore → after)
// or vertical cursor position within the node's bounding box (top half → before).
const findBlockAtCoords = (
	view: EditorView,
	event: MouseEvent,
): { pos: NodePosition; node: ProseMirrorNode; insertBefore: boolean } | null => {
	const rawPos = view.posAtCoords({ left: event.clientX, top: event.clientY })
	if (!rawPos) return null

	const doc = view.state.doc
	const $drop = doc.resolve(rawPos.pos)

	// Cursor is in the gap between siblings — direction follows which side the cursor is on.
	const adjacent = $drop.nodeAfter ?? $drop.nodeBefore
	if (adjacent && adjacent.isBlock) {
		const pos = ($drop.nodeAfter ? $drop.pos : $drop.pos - adjacent.nodeSize) as NodePosition
		return { pos, node: adjacent, insertBefore: !!$drop.nodeAfter }
	}

	// Walk up to the nearest block ancestor
	for (let d = $drop.depth; d >= 1; d--) {
		const node = $drop.node(d)
		if (!node.isBlock) continue
		const pos = resolvedNodePos($drop, d)
		const nodeDOM = view.nodeDOM(pos) as HTMLElement | null
		const rect = nodeDOM?.getBoundingClientRect()
		return {
			pos,
			node,
			insertBefore: rect ? event.clientY < (rect.top + rect.bottom) / 2 : true,
		}
	}

	return null
}

export {
	allAreSiblings,
	filterNonDefaultAttrs,
	findBlockAtCoords,
	getChildBlockPositions,
	getExtensionOptions,
	getSiblingPositions,
	nodeAt,
	nodeSelectionPos,
	prettifySelectedCode,
	resolvedNodePos,
}
