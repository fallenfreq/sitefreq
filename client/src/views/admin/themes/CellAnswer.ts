import { defineComponent, h, type PropType } from 'vue'

// axe's answer for a cell: its lowest ratio, or why it couldn't tell.
export type Answer =
	| { kind: 'ratio'; ratio: number; expected: number; foreground: string; background: string }
	| { kind: 'review'; why: string }

// Where a cell's check is: not yet (it hasn't been in view since the last change), being checked,
// checked with no text in it, or axe's answer.
export type CellCheck = 'waiting' | 'checking' | 'no-text' | Answer

// A cell's contrast: the lowest ratio axe measured in it, ticked if it passes.
export default defineComponent({
	props: { check: { type: [String, Object] as PropType<CellCheck>, required: true } },
	setup(props) {
		return () => {
			const { check } = props
			if (check === 'waiting') return h('span', { class: 'cell-answer' }, 'Not checked yet')
			if (check === 'checking') return h('span', { class: 'cell-answer' }, 'Checking…')
			if (check === 'no-text') return h('span', { class: 'cell-answer' }, 'No text to check')
			if (check.kind === 'review')
				return h('span', { class: 'cell-answer', title: check.why }, 'Needs review')
			const passes = check.ratio >= check.expected
			return h(
				'span',
				{
					class: ['cell-answer', passes ? 'passes' : 'fails'],
					title: `${check.foreground} on ${check.background}; needs ${check.expected}:1`,
				},
				`${passes ? '✓' : '✗'} ${check.ratio}:1`,
			)
		}
	},
})
