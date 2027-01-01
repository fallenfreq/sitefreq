import { cellAt, cellIn, count, tableAt, type CellAt } from '#/tableLines/table'
import type { Editor, EditorEvents } from '@tiptap/vue-3'
import { computed, onMounted, onUnmounted, shallowRef } from 'vue'

interface Address {
	/** Before the table, kept right as the page changes. */
	pos: number
	row: number
	column: number
}

/**
 * The cell whose row and column the controls are for: the one pointed at, else the cursor's.
 *
 * One pointed at stays the same as the page changes, until another is given or it's gone.
 */
export const useShownCell = (editor: Editor) => {
	const pointed = shallowRef<Address | null>(null)
	const state = shallowRef(editor.state)

	const atPointed = computed((): CellAt | null => {
		const cell = pointed.value
		const table = cell && tableAt(state.value.doc, cell.pos)
		return table && cell.row < count(table, 'row') && cell.column < count(table, 'column')
			? cellIn(table, cell.row, cell.column)
			: null
	})
	const shown = computed(
		() => atPointed.value ?? cellAt(state.value.doc, state.value.selection.$head.pos),
	)
	const pointAt = (cell: CellAt | null) => {
		pointed.value = cell && { pos: cell.table.pos, row: cell.row[0], column: cell.column[0] }
	}

	const onTransaction = ({ transaction }: EditorEvents['transaction']) => {
		if (pointed.value && transaction.docChanged) {
			const { pos, deleted } = transaction.mapping.mapResult(pointed.value.pos)
			pointed.value = deleted ? null : { ...pointed.value, pos }
		}
		state.value = editor.state
	}
	onMounted(() => {
		editor.on('transaction', onTransaction)
	})
	onUnmounted(() => {
		editor.off('transaction', onTransaction)
	})
	return { shown, isPointedAt: computed(() => atPointed.value !== null), pointAt, state }
}
