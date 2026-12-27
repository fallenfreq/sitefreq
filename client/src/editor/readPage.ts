// The page as the rules read it (design-system/validator/README.md, "The shape"): its blocks as hast elements,
// each tied to its block, and each block's own style as CSS, with the styles its text is written
// with.
import type { Worn } from '#/editor/extensions/ownLook'
import { readStyle } from '@sitefreq/design-system/validator'
import type { Mark, NodeType, Node as PMNode } from '@tiptap/pm/model'
import type { Element, ElementContent, Root } from 'hast'
import { h } from 'hastscript'

/** What a block always has on the page, which the page doesn't save (`blockWears`, ownLook.ts). */
export type Wears = (node: PMNode, pos: number) => Worn

/** A block's own style, or one its text is written with, as the rules that read CSS take it. */
export interface BlockStyle {
	/** The block's position on the page. */
	block: number
	css: ReturnType<typeof readStyle>
	/**
	 * It holds blocks, not text: `no-overflow-hidden` and `no-content-sized-box` run only on such
	 * a box (a plain box, a quote, a component block, a list and its items, a table, its rows and
	 * its cells).
	 */
	holdsBlocks: boolean
}

/** The page as the rules take it. */
export interface PageForRules {
	/**
	 * Its HTML as the page writes it, every setting included (the code view leaves out those at
	 * their defaults), and what each block always has beside them. The styles its text is
	 * written with are read under `styles` too.
	 */
	elements: Root
	/**
	 * Each element's block, by its position on the page, so a result lands on its block. A mark
	 * (bold, a link) isn't a block, so it's the one it's in.
	 */
	blockOf: ReadonlyMap<Element, number>
	/**
	 * Each block's own style, and each style its text is written with (a colour not from the
	 * theme), once for each written alike: a run of text isn't a block, so the block it's in is
	 * named.
	 */
	styles: readonly BlockStyle[]
}

/**
 * Whether a block of this type holds blocks, as ProseMirror says: not a leaf, and not holding text.
 * The page check reads it per block; the elements' list (`pnpm elements:blocks`) per element.
 */
export const holdsBlocks = (type: NodeType) => !type.isLeaf && !type.inlineContent

// An attribute list in ProseMirror's description of HTML: an object, not a child or a DOM node.
const isAttributes = (part: unknown): part is object =>
	typeof part === 'object' && part !== null && !Array.isArray(part) && !('nodeType' in part)

// Each attribute as the page writes it: named in lower case, as HTML's are, its value as text, and
// left out when there's none.
const propertiesOf = (attributes: object, worn: Worn) => {
	const properties: Record<string, string> = {}
	const entries: [string, unknown][] = Object.entries({ ...attributes, ...worn.attributes })
	for (const [name, value] of entries)
		if (value != null) properties[name.toLowerCase()] = String(value)
	const classes = [...worn.classes, ...(properties['class']?.split(/\s+/) ?? [])].filter(Boolean)
	if (classes.length) properties['class'] = [...new Set(classes)].join(' ')
	return properties
}

// A part of a block's HTML other than its own element, and a mark: no rule needs a mark's look.
const NOTHING_WORN: Worn = { classes: [], attributes: {} }

// Text or a block, and the marks on it still to be written.
interface Part {
	node: PMNode
	pos: number
	marks: readonly Mark[]
}

export function readPage(doc: PMNode, wears: Wears): PageForRules {
	const blockOf = new Map<Element, number>()
	const styles: BlockStyle[] = []
	const textStyles = new Set<string>()

	// One part of a block's HTML as ProseMirror describes it (its `toDOM`): a tag, its attributes
	// and what's in it, the hole (0) where the block's own blocks go.
	const element = (
		part: unknown,
		pos: number,
		inHole: () => ElementContent[],
		worn: Worn,
	): Element => {
		const [tag, ...rest]: unknown[] = Array.isArray(part) ? part : []
		if (typeof tag !== 'string')
			throw new Error("A block's HTML is written as DOM, not as a list the page reader reads")
		const [first, ...others] = rest
		const attributes = isAttributes(first) ? first : {}
		const inside = isAttributes(first) ? others : rest
		const built = h(
			tag,
			propertiesOf(attributes, worn),
			inside.map((child) =>
				child === 0
					? inHole()
					: typeof child === 'string'
						? child
						: element(child, pos, inHole, NOTHING_WORN),
			),
		)
		blockOf.set(built, pos)
		return built
	}

	// The blocks in a block, each at its position: the first one past the block's own.
	const blocksIn = (parent: PMNode, start: number) => {
		const parts: Part[] = []
		parent.forEach((node, offset) => {
			readMarkStyles(node, start - 1)
			parts.push({ node, pos: start + offset, marks: node.marks })
		})
		return written(parts, start - 1)
	}

	// Text and blocks side by side, those in one mark together in its element, as the page writes
	// them: a link holding bold text and an icon is one link.
	const written = (parts: readonly Part[], inBlock: number): ElementContent[] => {
		const content: ElementContent[] = []
		for (let i = 0; i < parts.length;) {
			const part = parts[i]
			if (!part) break
			const { node, pos, marks } = part
			const [mark] = marks
			if (!mark) {
				content.push(
					node.isText ? { type: 'text', value: node.text ?? '' } : block(node, pos),
				)
				i++
				continue
			}
			const after = parts.slice(i).findIndex(({ marks: [first] }) => !first?.eq(mark))
			const end = after === -1 ? parts.length : i + after
			const inMark = parts
				.slice(i, end)
				.map((inside) => ({ ...inside, marks: inside.marks.slice(1) }))
			const toDOM = mark.type.spec.toDOM
			if (!toDOM) throw new Error(`The ${mark.type.name} mark isn't written as HTML`)
			content.push(
				element(toDOM(mark, true), inBlock, () => written(inMark, inBlock), NOTHING_WORN),
			)
			i = end
		}
		return content
	}

	// The styles text, or an inline block, is written with: each of its marks' own (`toDOM`), on
	// the block it's in.
	const readMarkStyles = (inline: PMNode, pos: number) => {
		for (const mark of inline.marks) {
			const part = mark.type.spec.toDOM?.(mark, true)
			const [, attributes] = Array.isArray(part) ? part : []
			const style: unknown =
				isAttributes(attributes) && 'style' in attributes && attributes.style
			if (typeof style !== 'string' || !style || textStyles.has(`${pos} ${style}`)) continue
			textStyles.add(`${pos} ${style}`)
			styles.push({ block: pos, css: readStyle(style), holdsBlocks: false })
		}
	}

	const block = (node: PMNode, pos: number) => {
		const toDOM = node.type.spec.toDOM
		if (!toDOM) throw new Error(`A ${node.type.name} block isn't written as HTML`)
		const built = element(toDOM(node), pos, () => blocksIn(node, pos + 1), wears(node, pos))
		const { style } = built.properties
		if (typeof style === 'string')
			styles.push({
				block: pos,
				css: readStyle(style),
				holdsBlocks: holdsBlocks(node.type),
			})
		return built
	}

	const elements = h(null, blocksIn(doc, 0))
	// In the page's order, as a block is read after the blocks in it.
	return { elements, blockOf, styles: styles.sort((a, b) => a.block - b.block) }
}
