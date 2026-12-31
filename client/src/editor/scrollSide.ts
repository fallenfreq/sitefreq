import type { Editor } from '@tiptap/core'

type Side = 'top' | 'right' | 'bottom' | 'left'
type Sides = Record<Side, number>

const each = (value: number | Sides | undefined, unset: number): Sides =>
	typeof value === 'object'
		? value
		: {
				top: value ?? unset,
				right: value ?? unset,
				bottom: value ?? unset,
				left: value ?? unset,
			}

/**
 * Keeps the cursor clear of what covers one side of what it's typed in, by ProseMirror's own
 * scrolling: it scrolls once the cursor comes within `threshold` of that side, to `margin` from it.
 * ProseMirror takes one number per side for the whole editor, so each thing that covers a side sets
 * that side and keeps the others. Every side is given, as a missing one turns it off; one never set
 * keeps ProseMirror's own (0 and 5px).
 */
export const setScrollSide = (
	editor: Pick<Editor, 'options' | 'setOptions'>,
	side: Side,
	{ threshold, margin }: { threshold: number; margin: number },
) => {
	const { editorProps } = editor.options
	editor.setOptions({
		editorProps: {
			...editorProps,
			scrollThreshold: { ...each(editorProps.scrollThreshold, 0), [side]: threshold },
			scrollMargin: { ...each(editorProps.scrollMargin, 5), [side]: margin },
		},
	})
}
