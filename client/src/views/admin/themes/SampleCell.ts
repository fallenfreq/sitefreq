import { defineComponent, h, type PropType, type VNode } from 'vue'
import { FORCED_CLASS, type ForcedState } from './forceStates'
import type { SampleElement, StateSample } from './themeStateSamples'

// One column: what a sample wears for it.
export interface Column {
	key: string
	label: string
	classes: readonly string[]
	forced: readonly ForcedState[]
	disabled: boolean
}

// Every sample takes part in hover, pressing and focus inside, as an author's element does; a
// column adds only its own class.
const TAKES_PART = ['sf-on-hover', 'sf-on-active', 'sf-on-focus-within']

// Only HTML's form controls can be disabled (`:disabled`).
const CAN_BE_DISABLED = new Set([
	'button',
	'fieldset',
	'input',
	'optgroup',
	'option',
	'select',
	'textarea',
])

// A focused field also shows a text cursor, which a forced cell can't.
const TAKES_A_CURSOR = new Set(['input', 'textarea'])

/** Whether a column's state can be put on a sample: only a form control can be disabled. */
export const applies = (sample: StateSample, column: Column) =>
	!column.disabled || CAN_BE_DISABLED.has(sample.tag)

function renderElement(element: SampleElement, classes: readonly string[] = [], attrs = {}): VNode {
	return h(
		element.tag,
		{ ...element.attrs, ...attrs, class: [...(element.classes ?? []), ...classes] },
		element.content?.map((part) => (typeof part === 'string' ? part : renderElement(part))),
	)
}

// A sample as one column draws it, in the elements it sits in. The forced classes go on it and on
// those elements, as hover and focus inside hold on ancestors; not past the cell, which would reach
// every other cell.
export default defineComponent({
	props: {
		sample: { type: Object as PropType<StateSample>, required: true },
		column: { type: Object as PropType<Column>, required: true },
		extra: { type: Array as PropType<readonly string[]>, required: true },
		/** The look the sample wears now, when it isn't its column's own: a play has taken it off. */
		wearing: { type: Object as PropType<Column | undefined>, default: undefined },
	},
	setup(props) {
		return () => {
			const { sample, column, extra } = props
			if (!applies(sample, column))
				return h('span', { class: 'cant-apply' }, 'Only a form control can be disabled')
			// What the cell says about its column holds while it plays; only the look changes.
			const look = props.wearing ?? column
			const forced = look.forced.map((state) => FORCED_CLASS[state])
			let node = renderElement(
				sample,
				[...TAKES_PART, ...extra, ...look.classes, ...forced],
				look.disabled ? { disabled: '' } : {},
			)
			for (const wrapper of [...(sample.within ?? [])].reverse())
				node = h(
					wrapper.tag,
					{ ...wrapper.attrs, class: [...(wrapper.classes ?? []), ...forced] },
					[node],
				)
			const note =
				column.forced.includes('focus-visible') && TAKES_A_CURSOR.has(sample.tag)
					? h(
							'span',
							{ class: 'cell-note' },
							'Also shows a text cursor, which this can’t',
						)
					: null
			return [node, note]
		}
	},
})
