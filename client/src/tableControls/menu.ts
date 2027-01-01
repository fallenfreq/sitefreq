import {
	addLine,
	canDelete,
	deleteLines,
	duplicateLines,
	moveLines,
	toggleHeading,
} from '#/tableLines/changes'
import {
	headingsOf,
	howMany,
	targetsFor,
	type Axis,
	type CellAt,
	type Lines,
} from '#/tableLines/table'
import type { Transaction } from '@tiptap/pm/state'

export interface MenuItem {
	words: string
	icon: string
	/** With a line above it. */
	isApart?: boolean
	isDisabled?: boolean
	isDanger?: boolean
	/** For one that's on or off. */
	isOn?: boolean
	change: (tr: Transaction) => void
}

const WORDS = {
	row: { before: 'above', after: 'below', back: 'up', on: 'down' },
	column: { before: 'on the left', after: 'on the right', back: 'left', on: 'right' },
}
const ICONS = {
	row: {
		heading: 'toolbar',
		before: 'add_row_above',
		after: 'add_row_below',
		back: 'arrow_upward',
		on: 'arrow_downward',
	},
	column: {
		heading: 'dock_to_right',
		before: 'add_column_left',
		after: 'add_column_right',
		back: 'arrow_back',
		on: 'arrow_forward',
	},
}

/** What a row's or column's menu offers, for it or for the lines selected with it. */
export const menuOf = (axis: Axis, { table, row, column }: CellAt, lines: Lines): MenuItem[] => {
	const [first, past] = lines
	const several = howMany(table, axis, lines)
	const [other] = axis === 'row' ? column : row
	const words = WORDS[axis]
	const icons = ICONS[axis]
	const heading: MenuItem = {
		words: `Heading ${axis}`,
		icon: icons.heading,
		isOn: headingsOf(table)[axis],
		change: (tr) => toggleHeading(tr, table, axis),
	}
	const targets = targetsFor(table, axis, lines)
	const move = (by: 'back' | 'on', to: number | undefined): MenuItem => ({
		words: `Move ${words[by]}`,
		icon: icons[by],
		isApart: by === 'back',
		isDisabled: to === undefined,
		change: (tr) => {
			if (to !== undefined) moveLines(tr, table, axis, lines, to)
		},
	})
	return [
		...(first === 0 ? [heading] : []),
		{
			words: `Add ${axis} ${words.before}`,
			icon: icons.before,
			isApart: first === 0,
			change: (tr) => addLine(tr, table, axis, first, other),
		},
		{
			words: `Add ${axis} ${words.after}`,
			icon: icons.after,
			change: (tr) => addLine(tr, table, axis, past, other),
		},
		move(
			'back',
			targets.findLast((target) => target < first),
		),
		move(
			'on',
			targets.find((target) => target > first),
		),
		{
			words: 'Duplicate',
			icon: 'content_copy',
			change: (tr) => duplicateLines(tr, table, axis, lines),
		},
		{
			words: several > 1 ? `Delete ${several} ${axis}s` : `Delete ${axis}`,
			icon: 'delete',
			isApart: true,
			isDisabled: !canDelete(table, axis, lines),
			isDanger: true,
			change: (tr) => deleteLines(tr, table, axis, lines),
		},
	]
}
