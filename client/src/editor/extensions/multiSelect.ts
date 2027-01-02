import { PAGE_DOCUMENT } from '#/editor/pageDocument'
import { nodeAt, resolvedNodePos, type NodePosition } from '#/utils/editor/editorUtils'
import { Fragment, type NodeType, type Node as PMNode } from '@tiptap/pm/model'
import {
	NodeSelection,
	Plugin,
	PluginKey,
	type EditorState,
	type Transaction,
} from '@tiptap/pm/state'
import { CellSelection } from '@tiptap/pm/tables'
import { ReplaceAroundStep, ReplaceStep, Transform, type Step } from '@tiptap/pm/transform'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import { Extension, type CommandProps } from '@tiptap/vue-3'

export interface MultiSelectState {
	positions: NodePosition[]
}

type MultiSelectAction =
	| { action: 'add'; positions: NodePosition[] }
	| { action: 'remove'; pos: NodePosition }
	| { action: 'clear' }

// A change asked for partway through a transaction: its positions are in the document as it was
// then (after `at` steps), and the steps after map them as they map the rest.
interface MultiSelectRequest {
	at: number
	action: MultiSelectAction
}

export const multiSelectPluginKey = new PluginKey<MultiSelectState>('multiSelect')

// The one way to change which blocks are selected together: the commands below use it, and so
// does dropping several blocks. Requests in one transaction apply in the order asked.
export const askMultiSelect = (tr: Transaction, action: MultiSelectAction): Transaction => {
	const asked: MultiSelectRequest[] = tr.getMeta(multiSelectPluginKey) ?? []
	return tr.setMeta(multiSelectPluginKey, [...asked, { at: tr.steps.length, action }])
}

const applyAction = (positions: NodePosition[], action: MultiSelectAction): NodePosition[] => {
	if (action.action === 'add') return [...new Set([...positions, ...action.positions])]
	if (action.action === 'remove') return positions.filter((p) => p !== action.pos)
	return []
}

// On @tiptap/core, where TipTap declares its types: added through @tiptap/vue-3, which passes them
// on, they're lost when TypeScript reads a package that adds to them on core after this file.
declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		multiSelect: {
			/** Adds blocks, by their positions, to the blocks selected together. */
			addToMultiSelect: (positions: NodePosition[]) => ReturnType
			removeFromMultiSelect: (pos: NodePosition) => ReturnType
			clearMultiSelect: () => ReturnType
		}
	}
}

// Whether a step changes the block at pos in place, as a change to its attributes or type does
// (a to-do ticked, a paragraph turned into a heading): it rewrites only the block's start and
// end, around its content, or swaps a block with no content (an image) for one of its type.
// Tracking its position alone counts that as deleting it.
const changedInPlace = (step: Step, pos: number, doc: PMNode): boolean => {
	if (!(step instanceof ReplaceStep || step instanceof ReplaceAroundStep) || step.from !== pos)
		return false
	const node = doc.nodeAt(pos)
	const { content, openStart, openEnd } = step.slice
	const swap =
		openStart === 0 && openEnd === 0 && content.childCount === 1 ? content.firstChild : null
	if (!node || !swap || step.to !== pos + node.nodeSize) return false
	if (step instanceof ReplaceStep) return node.isLeaf && swap.type === node.type
	return (
		step.gapFrom === pos + 1
		&& step.gapTo === step.to - 1
		&& step.insert === 1
		&& swap.content.size === 0
	)
}

// The selected blocks that move, in page order. A block and one inside it can both be selected, but
// the one inside moves with its block: moving it again would copy it.
export const blocksToMove = (doc: PMNode, positions: NodePosition[]): NodePosition[] => {
	let end = -1
	return [...positions]
		.sort((a, b) => a - b)
		.filter((pos) => {
			if (pos < end) return false
			end = pos + nodeAt(doc, pos).nodeSize
			return true
		})
}

// The blocks that move to the target, or null when the target is one of them or inside one: the
// toolbar's tools and a drop both ask.
export const blocksToMoveTo = (
	doc: PMNode,
	positions: NodePosition[],
	target: NodePosition,
): NodePosition[] | null => {
	const blocks = blocksToMove(doc, positions)
	return blocks.some((p) => target >= p && target < p + nodeAt(doc, p).nodeSize) ? null : blocks
}

// Where the Move tools put blocks: before or after a block, or in its place (Replace).
export type MoveSide = 'before' | 'after' | 'replace'

// Which side of a block around the spot blocks go, when they can't be at the spot itself: a drag's,
// by where the pointer is.
type SideOfBlock = (block: NodePosition) => 'before' | 'after'

// Whole blocks on their way: the page's own, moved or copied, or new ones (no blocks).
export interface MovedBlocks {
	content: Fragment
	blocks: NodePosition[]
	isCopy: boolean
}

// Where blocks go, in the page as it is: in place of from–to, with what's put in there.
export interface BlockPlace {
	from: number
	to: number
	content: Fragment
	// The block around the spot they go beside, or null at the spot itself.
	beside: NodePosition | null
}

// Where blocks put at a spot (from = to), or in place of a block (from–to), go; null when nowhere.
// The page decides what a block may hold, and putting blocks where it doesn't allow them would have
// ProseMirror split blocks or add empty lines to make them fit. So: at the spot if they fit as they
// are, else beside the nearest block around it that holds them, else where one new wrapper holds
// them all (a new list around items, of the first one's kind), as ProseMirror's own drop does
// (dropPoint, which here keeps a Move tool's side, and checks the wrapper holds every block, not
// just the first). Replace takes only blocks that fit there as they are: a wrapper would make a
// paragraph a list item. For a move, the fit is checked on the page with the blocks taken out: one
// taken out can be the line an item must start with. A move to where the blocks already are goes
// nowhere. A copy, or something new, takes none out.
export const whereBlocksGo = (
	doc: PMNode,
	{ content, blocks, isCopy }: MovedBlocks,
	from: number,
	to: number,
	side: MoveSide | SideOfBlock,
): BlockPlace | null => {
	const end = (p: NodePosition) => p + nodeAt(doc, p).nodeSize
	const takenOut = isCopy ? [] : blocks
	const cameFrom = blocks[0] === undefined ? null : doc.resolve(blocks[0]).parent.type
	const into = new Transform(doc)
	for (const p of [...takenOut].reverse()) into.delete(p, end(p))
	const $into = (pos: number) => into.doc.resolve(into.mapping.map(pos))
	if (side === 'replace') {
		const $a = $into(from)
		const $b = $into(to)
		return $a.sameParent($b) && $a.parent.canReplace($a.index(), $b.index(), content)
			? { from, to, content, beside: null }
			: null
	}
	const first = takenOut[0]
	const last = takenOut.at(-1)
	const together = takenOut.every((p, i) => i === 0 || p === end(takenOut[i - 1]!))
	const alreadyThere = (pos: number) =>
		first !== undefined && last !== undefined && together && pos >= first && pos <= end(last)
	const $from = doc.resolve(from)
	for (const wrap of [false, true]) {
		for (let d = $from.depth; d >= 0; d--) {
			const beside = d < $from.depth ? resolvedNodePos($from, d + 1) : null
			const where = beside !== null && typeof side === 'function' ? side(beside) : side
			const pos = beside === null ? from : where === 'after' ? $from.after(d + 1) : beside
			const $pos = $into(pos)
			const put = wrap ? wrapper($pos.parent, $pos.index(), content, cameFrom) : content
			if (!put || !$pos.parent.canReplace($pos.index(), $pos.index(), put)) continue
			return alreadyThere(pos) ? null : { from: pos, to: pos, content: put, beside }
		}
	}
	return null
}

// Blocks in one new block of a kind, or null when it can't hold them all.
export const inNew = (type: NodeType, content: Fragment): Fragment | null =>
	type.validContent(content) ? Fragment.from(type.create(null, content)) : null

// The blocks inside the new wrapper (or wrappers: a table and a row around cells) that the parent
// takes at index i, or null when there's none or it can't hold them all. The kind the first came
// from, if the parent takes it: bullets and numbered items are one kind of item, and only their
// list says which, so any other would make a numbered item a bullet.
const wrapper = (
	parent: PMNode,
	i: number,
	content: Fragment,
	cameFrom: NodeType | null,
): Fragment | null => {
	const match = parent.contentMatchAt(i)
	const wrapping =
		cameFrom && match.matchType(cameFrom)
			? [cameFrom]
			: match.findWrapping(content.firstChild!.type)
	if (!wrapping?.length) return null
	return wrapping.reduceRight<Fragment | null>(
		(inner, type) => inner && inNew(type, inner),
		content,
	)
}

// Moves blocksToMoveTo's blocks in one go, to where whereBlocksGo put them: takes them out, then
// puts in what it gave. Returns where they start.
export const moveBlocks = (tr: Transaction, blocks: NodePosition[], place: BlockPlace): number => {
	const start = tr.steps.length
	for (const pos of [...blocks].reverse()) tr.delete(pos, pos + nodeAt(tr.doc, pos).nodeSize)
	const mapping = tr.mapping.slice(start)
	const at = mapping.map(place.from)
	tr.replaceWith(at, mapping.map(place.to), place.content)
	return at
}

const MultiSelectExtension = Extension.create({
	name: 'multiSelect',

	addCommands() {
		const ask =
			(action: MultiSelectAction) =>
			({ tr, dispatch }: CommandProps) => {
				if (dispatch) askMultiSelect(tr, action)
				return true
			}
		return {
			addToMultiSelect: (positions) => ask({ action: 'add', positions }),
			removeFromMultiSelect: (pos) => ask({ action: 'remove', pos }),
			clearMultiSelect: () => ask({ action: 'clear' }),
		}
	},

	addProseMirrorPlugins() {
		return [
			new Plugin<MultiSelectState>({
				key: multiSelectPluginKey,

				state: {
					init() {
						return { positions: [] }
					},

					apply(tr, prev) {
						const asked: MultiSelectRequest[] = tr.getMeta(multiSelectPluginKey) ?? []
						let positions = prev.positions
						const applyAskedAt = (at: number) => {
							for (const { action } of asked.filter((r) => r.at === at))
								positions = applyAction(positions, action)
						}
						tr.steps.forEach((step, i) => {
							applyAskedAt(i)
							positions = positions.flatMap((pos) => {
								if (changedInPlace(step, pos, tr.docs[i]!)) return [pos]
								const result = step.getMap().mapResult(pos, 1)
								return result.deleted ? [] : [result.pos as NodePosition]
							})
						})
						applyAskedAt(tr.steps.length)
						return { positions }
					},
				},

				props: {
					// What the toolbar acts on wears the theme's sf-on-targeted: blocks selected together,
					// and one selected on its own, which ProseMirror marks only with its own class.
					decorations(state) {
						const selected = { class: 'sf-on-targeted' }
						const decorations = (
							multiSelectPluginKey.getState(state)?.positions ?? []
						).map((pos) =>
							Decoration.node(pos, pos + nodeAt(state.doc, pos).nodeSize, selected),
						)
						const { selection } = state
						if (selection instanceof NodeSelection)
							decorations.push(
								Decoration.node(selection.from, selection.to, selected),
							)
						// Cells selected together are targeted too, each on its own.
						if (selection instanceof CellSelection)
							selection.forEachCell((cell, pos) => {
								decorations.push(
									Decoration.node(pos, pos + cell.nodeSize, selected),
								)
							})
						return DecorationSet.create(state.doc, decorations)
					},
				},
			}),
		]
	},
})

// --- Multi-drag ---
// The picture that follows the pointer while dragging several blocks: a floating card with
// a count and copies of the first three blocks. It's placed at the page's corner and all but
// invisible; the browser takes its snapshot from it, then it's removed.
const createMultiDragPreview = (view: EditorView, sorted: NodePosition[]): HTMLElement => {
	const wrap = document.createElement('div')
	wrap.className = 'sf-depth-3 sf-is-overlay sl-stack sf-gap-xs'
	wrap.style.cssText =
		'position:fixed;top:0;left:0;pointer-events:none;opacity:0.001;overflow:hidden;max-width:480px;'

	// A count of what's picked, in the accent so it pops: not the brand, which is the main thing to do.
	const count = document.createElement('span')
	count.className =
		'sf-counter sf-single-line sf-size-2xs sf-text-xs sf-loudness-3 sf-bg-accent sf-color-fg_on_accent'
	count.textContent = `${sorted.length} blocks`
	count.style.alignSelf = 'start'
	wrap.appendChild(count)

	// Copies render as they do in the editor, in a document as wide as the page's, as far as the card
	// goes: a document is a container, so it takes no width from what's in it. The stack's gap spaces
	// them, not their margins.
	const content = document.createElement('div')
	content.className = `${PAGE_DOCUMENT} sl-stack sf-gap-xs`
	content.style.cssText = `width: ${view.dom.clientWidth}px; max-width: 100%;`
	for (const pos of sorted.slice(0, 3)) {
		const dom = view.nodeDOM(pos) as HTMLElement | null
		if (!dom) continue
		const clone = dom.cloneNode(true) as HTMLElement
		content.appendChild(clone)
	}
	if (sorted.length > 3) {
		const more = document.createElement('p')
		more.className = 'sf-text-xs sf-loudness-1'
		more.textContent = `+${sorted.length - 3} more…`
		content.appendChild(more)
	}
	wrap.appendChild(content)
	return wrap
}

// The blocks selected together that move, in page order.
export const selectedToMove = (state: EditorState): NodePosition[] =>
	blocksToMove(state.doc, multiSelectPluginKey.getState(state)?.positions ?? [])

// The blocks that go with a block as it's dragged: the selected ones when it's one of them, or holds
// one (the handle can show for a block around those selected), else the block alone. One inside a
// selected block is dragged on its own, selected or not.
export const blocksDraggedWith = (view: EditorView, pos: NodePosition): NodePosition[] => {
	const end = pos + nodeAt(view.state.doc, pos).nodeSize
	const selected = selectedToMove(view.state)
	return selected.length > 1 && selected.some((p) => p >= pos && p < end) ? selected : [pos]
}

// Shows several blocks by the pointer as they're dragged.
export const showMultiDragPreview = (
	view: EditorView,
	blocks: NodePosition[],
	{ dataTransfer }: DragEvent,
): void => {
	if (!dataTransfer) return
	const preview = createMultiDragPreview(view, blocks)
	document.body.appendChild(preview)
	dataTransfer.setDragImage(preview, 0, 0)
	requestAnimationFrame(() => preview.remove())
}

export { MultiSelectExtension }
