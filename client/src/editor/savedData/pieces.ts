// The switch between saved data as a page writes it, `{{company.phone}}`, and the piece it is in the editor
// (T-316), both ways. The page is saved with the text.
import { asWritten, dataInText } from '@sitefreq/shared/dataInText'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import type { Transform } from '@tiptap/pm/transform'

/** The piece's name in the editor (savedData.ts). */
export const SAVED_DATA = 'savedData'

/** What a piece stands for: `company.phone`. */
export const pathOf = (piece: PMNode) => String(piece.attrs['path'])

/** Whether text here is code, in a block or a line, which shows what's written. */
export const isInCode = (node: PMNode, parent: PMNode | null) =>
	!!parent?.type.spec.code || node.marks.some(({ type }) => type.name === 'code')

// Puts each replacement in place of what's there, its marks kept. The last first, so the others keep their
// places.
function replaceEach(
	change: Transform,
	found: readonly { from: number; to: number; by: (marks: PMNode['marks']) => PMNode }[],
) {
	for (const { from, to, by } of [...found].reverse())
		change.replaceWith(from, to, by(change.doc.nodeAt(from)?.marks ?? []))
}

/**
 * Puts each piece back as it's written, in all of the page or only in code: how it's saved and shown as
 * code. The transform's mapping carries a place on the page to its place in the text, and its inverse back.
 */
export function withDataAsText<Change extends Transform>(
	change: Change,
	onlyInCode = false,
): Change {
	const { schema } = change.doc.type
	const found: Parameters<typeof replaceEach>[1][number][] = []
	change.doc.descendants((node, pos, parent) => {
		if (node.type.name !== SAVED_DATA || (onlyInCode && !isInCode(node, parent))) return
		const text = asWritten(pathOf(node))
		found.push({ from: pos, to: pos + node.nodeSize, by: (marks) => schema.text(text, marks) })
	})
	replaceEach(change, found)
	return change
}

function withDataAsPieces<Change extends Transform>(change: Change): Change {
	const piece = change.doc.type.schema.nodes[SAVED_DATA]
	if (!piece) throw new Error("The editor was made without saved data's piece")
	const found: Parameters<typeof replaceEach>[1][number][] = []
	change.doc.descendants((node, pos, parent) => {
		if (!node.isText || isInCode(node, parent)) return
		for (const { from, to, path } of dataInText(node.text ?? ''))
			found.push({
				from: pos + from,
				to: pos + to,
				by: (marks) => piece.create({ path }, null, marks),
			})
	})
	replaceEach(change, found)
	return change
}

/** Keeps all saved data a piece, and text in code, after each change. The whole page is read: a change of
 * marks alone, such as inline code taken off, writes no range to look in. */
export const keepPieces = () =>
	new Plugin({
		appendTransaction: (transactions, _, { tr }) => {
			if (!transactions.some(({ docChanged }) => docChanged)) return null
			return withDataAsText(withDataAsPieces(tr), true).docChanged ? tr : null
		},
	})
