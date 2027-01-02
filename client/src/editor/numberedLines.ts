import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { DOMSerializer } from '@tiptap/pm/model'
import { TextSelection } from '@tiptap/pm/state'
import type { EditorView, NodeView } from '@tiptap/pm/view'

/** Where each line of the text starts, as an offset into it. */
const lineStarts = (text: string) => {
	const starts = [0]
	for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) starts.push(i + 1)
	return starts
}
/** The line an offset into the text is on. */
const lineAt = (text: string, offset: number) => lineStarts(text.slice(0, offset)).length - 1

/**
 * A code block drawn as its own `pre`, holding its lines' numbers and its code as two cells side by
 * side in a scroll area: the numbers outside the code that's typed in, where the cursor would stop
 * at one, and not part of the document, so they're never copied, saved or undone. Not read out. A
 * press before the code puts the cursor at the start of the line beside it. The box keeps its size's
 * room, and the numbers and the code are a gap apart, which the theme covers while code passes under
 * the pinned numbers. `shows` is given the scroll area, as it's drawn, and `codeStart` how far in
 * from its left edge the code starts, past the numbers and the gap, as drawn and whenever either
 * resizes, to keep the cursor clear of the numbers.
 *
 * Each number is one row of the code's. A line that wraps takes more, so while lines wrap each
 * number is as many rows as its line. A line's rows change only with its text or the code's width
 * (a font arriving, the box resized), so a change counts again only the lines it changed, and a new
 * size all of them.
 */
export const numberedLines =
	({
		wraps,
		shows,
		codeStart,
	}: {
		wraps: () => boolean
		shows: (scrollArea: HTMLElement) => void
		codeStart: (distance: number) => void
	}) =>
	({
		node,
		view,
		getPos,
	}: {
		node: ProseMirrorNode
		view: EditorView
		getPos: () => number | undefined
	}): NodeView => {
		const spec = node.type.spec.toDOM?.(node)
		if (!spec) throw new Error(`${node.type.name} has no drawing of its own`)
		const { dom, contentDOM } = DOMSerializer.renderSpec(document, spec)
		if (!(dom instanceof HTMLElement) || !contentDOM)
			throw new Error(`${node.type.name} draws no element to type in`)

		// Code reads left to right on any page, as the numbers are pinned to the left.
		dom.dir = 'ltr'
		// The scroll area, of the numbers and the code a gap apart: the numbers keep their width and the
		// code takes the rest. It scrolls both ways once the code outgrows it: how tall it may be is the
		// place it's in's. Whether it shows its scrollbars is the reader's (CodeBox.vue). The numbers
		// stay at its edge as the code passes under them.
		const scrollArea = document.createElement('span')
		scrollArea.className = 'sl-split sl-scroll-x sl-scroll-y'
		const numbers = document.createElement('span')
		numbers.className = 'code-box__numbers sl-pin-left'
		numbers.contentEditable = 'false'
		numbers.ariaHidden = 'true'
		const codeCell = document.createElement('span')
		codeCell.appendChild(contentDOM)
		scrollArea.appendChild(numbers)
		scrollArea.appendChild(codeCell)
		dom.replaceChildren(scrollArea)

		let shown = node

		// A press before the code (the box's room, the numbers, the gap) puts the cursor at the start of
		// the line beside it, as one in an input's room does, and a drag from there selects to where it
		// goes: before the code, to the start of the line beside the pointer. Left to the browser, Chrome
		// puts the cursor at the code's start, as nothing there holds anything to type in.
		// Decided by where, not what's pressed: code scrolled under the numbers' gap is under the
		// theme's cover there, and a press on it is still before the code.
		const codeStartX = () =>
			numbers.getBoundingClientRect().right
			+ parseFloat(getComputedStyle(scrollArea).columnGap)
		// The scroll area's own scrollbars are the browser's, to scroll by.
		const isOnScrollbar = (x: number, y: number) => {
			const { left, top, right, bottom } = scrollArea.getBoundingClientRect()
			const inside = x >= left && x < right && y >= top && y < bottom
			return (
				inside
				&& (y >= top + scrollArea.clientTop + scrollArea.clientHeight
					|| x >= left + scrollArea.clientLeft + scrollArea.clientWidth)
			)
		}
		const pressedBeforeCode = (event: Event) =>
			event instanceof MouseEvent
			&& event.clientX < codeStartX()
			&& !isOnScrollbar(event.clientX, event.clientY)
		const lineStartBeside = (y: number) => {
			const rows = [...numbers.children]
			const line = Math.max(
				0,
				rows.findLastIndex((row) => row.getBoundingClientRect().top <= y),
			)
			return (getPos() ?? 0) + 1 + (lineStarts(shown.textContent)[line] ?? 0)
		}
		const pressBeforeCode = (event: MouseEvent) => {
			if (event.button !== 0 || !pressedBeforeCode(event)) return
			event.preventDefault()
			const anchor = lineStartBeside(event.clientY)
			const select = (head: number) => {
				const start = (getPos() ?? 0) + 1
				const within = Math.min(Math.max(head, start), start + shown.content.size)
				view.dispatch(
					view.state.tr.setSelection(
						TextSelection.create(view.state.doc, anchor, within),
					),
				)
			}
			select(anchor)
			view.focus()
			const drag = ({ clientX, clientY }: MouseEvent) =>
				select(
					clientX < codeStartX()
						? lineStartBeside(clientY)
						: (view.posAtCoords({ left: clientX, top: clientY })?.pos ?? anchor),
				)
			const drop = () => {
				removeEventListener('mousemove', drag)
				removeEventListener('mouseup', drop)
			}
			addEventListener('mousemove', drag)
			addEventListener('mouseup', drop)
		}
		dom.addEventListener('mousedown', pressBeforeCode)

		const draw = () => {
			const count = lineStarts(shown.textContent).length
			while (numbers.children.length < count) {
				const number = document.createElement('span')
				number.dataset['line'] = String(numbers.children.length + 1)
				numbers.appendChild(number)
			}
			while (numbers.children.length > count) numbers.lastElementChild?.remove()
		}

		// The rows each line takes while lines wrap, as last counted, and the width they were counted at.
		let rows: number[] = []
		let countedAt = 0
		// Measured on the code's cell: the code in it takes the cell's line height.
		const rowHeight = () => parseFloat(getComputedStyle(codeCell).lineHeight)
		/** The rows of lines `from` up to `to`: the step from each one's start to the next's, in rows.
		 * Counted, as a browser puts an empty line's start a little off its row (Firefox). All read
		 * before any is written, so the page is laid out once. */
		const countRows = (from: number, to: number) => {
			const starts = lineStarts(shown.textContent)
			const at = (getPos() ?? 0) + 1
			const row = rowHeight()
			const tops: number[] = []
			for (let line = from; line <= to; line++) {
				const start = starts[line]
				tops.push(
					start === undefined
						? codeCell.getBoundingClientRect().bottom
						: view.coordsAtPos(at + start, 1).top,
				)
			}
			return tops.slice(1).map((top, i) => Math.max(1, Math.round((top - tops[i]!) / row)))
		}
		const showRows = (from: number) => {
			const shownNumbers = numbers.querySelectorAll<HTMLElement>(':scope > *')
			for (let line = from; line < shownNumbers.length; line++) {
				const count = rows[line]
				if (count === undefined) shownNumbers[line]?.style.removeProperty('block-size')
				else shownNumbers[line]?.style.setProperty('block-size', `${count}lh`)
			}
		}
		const countAll = () => {
			rows = wraps() ? countRows(0, lineStarts(shown.textContent).length) : []
			countedAt = codeCell.clientWidth
			showRows(0)
		}
		/** After a change to lines `from` to `oldTo`, now `from` to `newTo`. */
		const countChanged = (from: number, oldTo: number, newTo: number, oldCount: number) => {
			if (!wraps()) return
			if (rows.length !== oldCount) return countAll()
			rows = [...rows.slice(0, from), ...countRows(from, newTo + 1), ...rows.slice(oldTo + 1)]
			showRows(from)
		}

		// A new width, a font arriving, or wrapping turned on or off: counted afresh, unless the rows
		// already counted are the code's height, as after a change counted line by line.
		const resized = new ResizeObserver(() => {
			const counted = rows.reduce((sum, count) => sum + count, 0)
			const fits =
				Math.round(codeCell.getBoundingClientRect().height / rowHeight()) === counted
			if (!wraps() ? rows.length > 0 : codeCell.clientWidth !== countedAt || !fits) countAll()
		})
		draw()
		resized.observe(codeCell)
		shows(scrollArea)

		// The numbers are in front of code scrolled along, so the cursor is kept clear of them by the
		// editor's own scrolling (CodeBox.vue), back to where the code starts. Measured, as the numbers'
		// width and the gap are the theme's, whenever the numbers or the code's cell resize. A new gap
		// alone moves code too long for the box without resizing it: caught at the next resize.
		const measured = new ResizeObserver(() =>
			codeStart(codeStartX() - scrollArea.getBoundingClientRect().left),
		)
		measured.observe(numbers, { box: 'border-box' })
		measured.observe(codeCell, { box: 'border-box' })

		// Counted once ProseMirror has drawn the change: it updates this view before the lines in it.
		let pending: (() => void) | null = null
		const afterDrawing = (count: () => void) => {
			const isFirst = !pending
			// Two changes before it's drawn: all counted.
			pending = isFirst ? count : countAll
			if (isFirst)
				queueMicrotask(() => {
					const counting = pending
					pending = null
					counting?.()
				})
		}

		const styledHere: readonly Node[] = [dom, scrollArea, contentDOM]
		return {
			dom,
			contentDOM,
			update: (next) => {
				if (
					next.type !== shown.type
					|| JSON.stringify(next.attrs) !== JSON.stringify(shown.attrs)
				)
					return false
				const start = shown.content.findDiffStart(next.content)
				const ends = shown.content.findDiffEnd(next.content)
				const was = shown
				shown = next
				draw()
				if (start === null || !ends) return true
				// As ProseMirror reads a change: where the changed parts overlap, the end moves on.
				const overlap = Math.max(0, start - Math.min(ends.a, ends.b))
				const oldText = was.textContent
				const newText = next.textContent
				const from = lineAt(newText, start)
				const oldTo = lineAt(oldText, ends.a + overlap)
				const newTo = lineAt(newText, ends.b + overlap)
				const oldCount = lineStarts(oldText).length
				afterDrawing(() => countChanged(from, oldTo, newTo, oldCount))
				return true
			},
			// The numbers, and the classes and style this view and its place give the box, its scroll
			// area and the code.
			ignoreMutation: (mutation) =>
				numbers.contains(mutation.target)
				|| (mutation.type === 'attributes' && styledHere.includes(mutation.target)),
			// A press before the code is this view's, not ProseMirror's, which would put the cursor at the
			// code's start; one on the scroll area's scrollbars is the browser's, to scroll by.
			stopEvent: (event) =>
				event.type === 'mousedown'
				&& event instanceof MouseEvent
				&& (pressedBeforeCode(event) || isOnScrollbar(event.clientX, event.clientY)),
			destroy: () => {
				resized.disconnect()
				measured.disconnect()
			},
		}
	}
