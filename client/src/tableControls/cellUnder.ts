import { cellAt, cellIn, type CellAt, type TableAt } from '#/tableLines/table'
import type { EditorView } from '@tiptap/pm/view'
import { lineAt, tableElement, type TablePlace } from './measure'

// How far outside a table half of a control reaches.
const REACH = 14

/**
 * The cell the pointer is over: of the innermost table, but the one whose controls show keeps it over the
 * half of a control that's outside it.
 */
export const cellUnder = (
	view: EditorView,
	target: Element,
	{ clientX, clientY }: PointerEvent,
	showing: TableAt | null,
	placeOf: (table: TableAt) => TablePlace | null,
): CellAt | null => {
	// Not something over the page, such as the toolbar.
	if (!view.dom.contains(target) && !target.contains(view.dom)) return null
	const element = target.closest('td, th')
	let table =
		element && view.dom.contains(element)
			? (cellAt(view.state.doc, view.posAtDOM(element, 0))?.table ?? null)
			: null
	const shown = showing && placeOf(showing)?.seen
	if (shown) {
		const isInside = table && tableElement(view, showing)?.contains(tableElement(view, table))
		const isNear =
			clientX > shown.left - REACH
			&& clientX < shown.right + REACH
			&& clientY > shown.top - REACH
			&& clientY < shown.bottom + REACH
		if (isNear && !isInside) table = showing
	}
	const place = table && placeOf(table)
	if (!table || !place) return null
	return cellIn(table, lineAt(place, 'row', clientY), lineAt(place, 'column', clientX))
}
