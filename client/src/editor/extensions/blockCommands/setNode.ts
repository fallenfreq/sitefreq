import { getNodeType, isNodeActive, type RawCommands } from '@tiptap/core'
import { setBlockType } from '@tiptap/pm/commands'
import type { Attrs } from '@tiptap/pm/model'
import { liftTarget } from '@tiptap/pm/transform'

export const clearNodes: RawCommands['clearNodes'] =
	() =>
	({ tr, dispatch }) => {
		const { ranges } = tr.selection

		if (!dispatch) return true

		// Earlier commands may already have changed the document.
		const startMapsLength = tr.mapping.maps.length

		ranges.forEach(({ $from: { pos: from }, $to: { pos: to } }) => {
			// A lift can only run once the nesting above it is gone, so the number of sweeps is
			// bounded by how deep the range is.
			const depthMapping = tr.mapping.slice(startMapsLength)
			let maxSweeps = 1

			tr.doc.nodesBetween(depthMapping.map(from), depthMapping.map(to), (_node, pos) => {
				maxSweeps = Math.max(maxSweeps, tr.doc.resolve(pos).depth + 1)
			})

			// Swept until no more lifts are possible: one can make nested items liftable.
			for (let sweep = 0; sweep < maxSweeps; sweep += 1) {
				const docBefore = tr.doc
				const sweepMapsLength = tr.mapping.maps.length
				const rangeMapping = tr.mapping.slice(startMapsLength)

				// Positions are docBefore's; the mapping is made again after each change.
				let cachedMapsLength = sweepMapsLength
				let sweepMapping = tr.mapping.slice(sweepMapsLength)

				docBefore.nodesBetween(
					rangeMapping.map(from),
					rangeMapping.map(to),
					(node, pos) => {
						if (node.type.isText) return

						if (tr.mapping.maps.length !== cachedMapsLength) {
							cachedMapsLength = tr.mapping.maps.length
							sweepMapping = tr.mapping.slice(sweepMapsLength)
						}

						const $mappedFrom = tr.doc.resolve(sweepMapping.map(pos))
						const $mappedTo = tr.doc.resolve(sweepMapping.map(pos + node.nodeSize))
						const nodeRange = $mappedFrom.blockRange($mappedTo)

						if (!nodeRange) return

						const targetLiftDepth = liftTarget(nodeRange)

						if (node.type.isTextblock) {
							const { defaultType } = $mappedFrom.parent.contentMatchAt(
								$mappedFrom.index(),
							)
							const target = tr.doc.nodeAt(nodeRange.start)

							// The block keeps its own settings; TipTap's took the type's defaults.
							if (
								defaultType
								&& target
								&& !target.hasMarkup(
									defaultType,
									defaultType.create(target.attrs).attrs,
								)
								&& defaultType.validContent(target.content)
							)
								tr.setNodeMarkup(nodeRange.start, defaultType, target.attrs)
						}

						if (targetLiftDepth || targetLiftDepth === 0)
							tr.lift(nodeRange, targetLiftDepth)
					},
				)

				if (tr.doc.eq(docBefore)) break
			}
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
