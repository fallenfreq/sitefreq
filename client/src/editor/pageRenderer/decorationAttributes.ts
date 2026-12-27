import type { Decoration, DecorationAttrs } from '@tiptap/pm/view'

/**
 * A decoration's attributes, which ProseMirror keeps on its `type`, left out of its published types
 * (TipTap's types for a node view's decorations name it). Read with checks, so a change in
 * ProseMirror gives none rather than wrong ones, and the check of a published page's coloured code
 * fails.
 */
export const decorationAttributes = (decoration: Decoration): DecorationAttrs | undefined => {
	if (!('type' in decoration)) return undefined
	const { type } = decoration
	if (typeof type !== 'object' || type === null || !('attrs' in type)) return undefined
	const { attrs } = type
	if (typeof attrs !== 'object' || attrs === null) return undefined
	const attributes: DecorationAttrs = {}
	for (const [name, value] of Object.entries(attrs))
		if (typeof value === 'string') attributes[name] = value
	return attributes
}
