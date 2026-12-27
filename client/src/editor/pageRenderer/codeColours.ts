import type { Node as PMNode } from '@tiptap/pm/model'
import { EditorState, type Plugin } from '@tiptap/pm/state'
import type { DecorationAttrs } from '@tiptap/pm/view'
import { decorationAttributes } from './decorationAttributes'

/** A stretch of a code block's text and the attributes it's drawn with, by its offset in the text. */
export interface Colour {
	from: number
	to: number
	attributes: DecorationAttrs
}

/**
 * The colours of each code block (a textblock whose spec says `code`), as the plugins' decorations
 * draw them in an editor: the decorations inside its text. The plugins are given the page in a
 * state of their own, with no editor view.
 */
export function codeColours(
	doc: PMNode,
	plugins: readonly Plugin[],
): ReadonlyMap<PMNode, readonly Colour[]> {
	const blocks: { node: PMNode; start: number }[] = []
	doc.descendants((node, pos) => {
		if (node.isTextblock && node.type.spec.code) blocks.push({ node, start: pos + 1 })
	})
	const colours = new Map<PMNode, Colour[]>()
	if (!blocks.length) return colours
	const state = EditorState.create({ doc, plugins: [...plugins] })
	for (const plugin of plugins) {
		const source = plugin.props.decorations?.call(plugin, state)
		source?.forEachSet((set) => {
			for (const { node, start } of blocks) {
				const end = start + node.content.size
				for (const decoration of set.find(start, end)) {
					const { from, to } = decoration
					if (from < start || to > end || from === to) continue
					const attributes = decorationAttributes(decoration)
					if (!attributes) continue
					const inBlock = colours.get(node) ?? []
					inBlock.push({ from: from - start, to: to - start, attributes })
					colours.set(node, inBlock)
				}
			}
		})
	}
	return colours
}
