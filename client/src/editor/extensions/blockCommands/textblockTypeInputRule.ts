import {
	callOrReturn,
	InputRule,
	type ExtendedRegExpMatchArray,
	type InputRuleFinder,
} from '@tiptap/core'
import type { Attrs, NodeType } from '@tiptap/pm/model'

// TipTap's rule that changes a block's type when its shortcut is typed (`## `), but the block keeps
// its own settings: TipTap's gave it the type's defaults.
export function textblockTypeInputRule(config: {
	find: InputRuleFinder
	type: NodeType
	getAttributes?: Attrs | ((match: ExtendedRegExpMatchArray) => Attrs) | false | null
}) {
	return new InputRule({
		find: config.find,
		handler: ({ state, range, match }) => {
			const $start = state.doc.resolve(range.from)
			const attributes = callOrReturn(config.getAttributes, undefined, match) || {}

			if (
				!$start
					.node(-1)
					.canReplaceWith($start.index(-1), $start.indexAfter(-1), config.type)
			)
				return null

			state.tr
				.delete(range.from, range.to)
				.setBlockType(range.from, range.from, config.type, (node) => ({
					...node.attrs,
					...attributes,
				}))

			// Undefined, not null, which would mean the rule didn't apply.
			return undefined
		},
	})
}
