import { defineComponent, h, type PropType } from 'vue'

// axe's answer for a cell: its lowest ratio, or why it couldn't tell.
export type Answer =
	| { kind: 'ratio'; ratio: number; expected: number; foreground: string; background: string }
	| { kind: 'review'; why: string }

// A cell's contrast: the lowest ratio axe measured in it, ticked if it passes.
export default defineComponent({
	props: { answer: { type: Object as PropType<Answer | undefined>, default: undefined } },
	setup(props) {
		return () => {
			const { answer } = props
			if (!answer) return h('span', { class: 'cell-answer' }, 'Not checked')
			if (answer.kind === 'review')
				return h('span', { class: 'cell-answer', title: answer.why }, 'Needs review')
			const passes = answer.ratio >= answer.expected
			return h(
				'span',
				{
					class: ['cell-answer', passes ? 'passes' : 'fails'],
					title: `${answer.foreground} on ${answer.background}; needs ${answer.expected}:1`,
				},
				`${passes ? '✓' : '✗'} ${answer.ratio}:1`,
			)
		}
	},
})
