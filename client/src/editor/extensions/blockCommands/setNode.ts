import { getNodeType, isNodeActive, type RawCommands } from '@tiptap/core'
import { setBlockType } from '@tiptap/pm/commands'
import type { Attrs } from '@tiptap/pm/model'
import { liftTarget } from '@tiptap/pm/transform'

export const clearNodes: RawCommands['clearNodes'] =
	() =>
	({ state, tr, dispatch }) => {
		const { selection } = tr
		const { ranges } = selection

		if (!dispatch) return true

		ranges.forEach(({ $from, $to }) => {
			state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
				if (node.type.isText) return

				const { doc, mapping } = tr
				const $mappedFrom = doc.resolve(mapping.map(pos))
				const $mappedTo = doc.resolve(mapping.map(pos + node.nodeSize))
				const nodeRange = $mappedFrom.blockRange($mappedTo)

				if (!nodeRange) return

				const targetLiftDepth = liftTarget(nodeRange)

				if (node.type.isTextblock) {
					const { defaultType } = $mappedFrom.parent.contentMatchAt($mappedFrom.index())

					// The block keeps its own settings; TipTap's took the type's defaults.
					tr.setNodeMarkup(nodeRange.start, defaultType, node.attrs)
				}

				if (targetLiftDepth || targetLiftDepth === 0) tr.lift(nodeRange, targetLiftDepth)
			})
		})

		return true
	}

export const setNode: RawCommands['setNode'] =
	(typeOrName, attributes = {}) =>
	({ state, dispatch, chain }) => {
		const type = getNodeType(typeOrName, state.schema)

		let attributesToCopy: Attrs | undefined

		if (state.selection.$anchor.sameParent(state.selection.$head))
			attributesToCopy = state.selection.$anchor.parent.attrs

		if (!type.isTextblock) {
			console.warn('[tiptap warn]: Currently "setNode()" only supports text block nodes.')

			return false
		}

		return chain()
			.command(({ commands }) => {
				if (setBlockType(type, { ...attributesToCopy, ...attributes })(state)) return true

				return commands.clearNodes()
			})
			.command(({ state: updatedState, tr }) => {
				// TipTap's own check, so can() answers as TipTap's does.
				if (!setBlockType(type, { ...attributesToCopy, ...attributes })(updatedState))
					return false

				// Each block keeps its own settings. TipTap's gave every block those of the
				// selection's parent: none for text across blocks, the surrounding block's for one
				// selected as a whole.
				if (dispatch) {
					for (const { $from, $to } of updatedState.selection.ranges)
						tr.setBlockType($from.pos, $to.pos, type, (node) => ({
							...node.attrs,
							...attributes,
						}))
					tr.scrollIntoView()
				}

				return true
			})
			.run()
	}

export const toggleNode: RawCommands['toggleNode'] =
	(typeOrName, toggleTypeOrName, attributes = {}) =>
	({ state, commands }) => {
		const type = getNodeType(typeOrName, state.schema)
		const toggleType = getNodeType(toggleTypeOrName, state.schema)
		const isActive = isNodeActive(state, type, attributes)

		// setNode keeps each block's own settings; TipTap's passed it the selection's parent's.
		if (isActive) return commands.setNode(toggleType)

		return commands.setNode(type, attributes)
	}
