import { onUnmounted } from 'vue'

// How far a press moves before it's a drag.
const SLACK = 5

/** A pointer's place on the screen. */
export interface Point {
	x: number
	y: number
}

/**
 * Dragging a button that can be pressed too: a press that moves is a drag; one that doesn't is a click,
 * which is the button's own. It's the pointer that pressed it that drags it, wherever it goes.
 */
export const useDrag = (does: {
	start: () => void
	/** Every frame, as the page can scroll under a pointer held still. */
	move: (point: Point) => void
	/** Let go there, or given up: by Escape, or the browser taking the pointer. */
	end: (point: Point | null) => void
}) => {
	let stop: (() => void) | null = null
	// The browser clicks the button the pointer is let go on, after a drag too.
	let wasDragged = false

	const onPress = (press: PointerEvent) => {
		if (press.button !== 0 || !(press.currentTarget instanceof Element)) return
		stop?.()
		wasDragged = false
		press.currentTarget.setPointerCapture(press.pointerId)
		let point: Point = { x: press.clientX, y: press.clientY }
		let frame = 0

		const follow = () => {
			does.move(point)
			frame = requestAnimationFrame(follow)
		}
		const end = (at: Point | null) => {
			stop?.()
			if (wasDragged) does.end(at)
		}
		// Another finger's are no part of it.
		const ofThis = (run: (event: PointerEvent) => void) => (event: PointerEvent) => {
			if (event.pointerId === press.pointerId) run(event)
		}
		const onMove = ofThis(({ clientX, clientY }) => {
			point = { x: clientX, y: clientY }
			if (wasDragged) return
			if (Math.hypot(clientX - press.clientX, clientY - press.clientY) < SLACK) return
			wasDragged = true
			does.start()
			follow()
		})
		const onUp = ofThis(() => {
			end(point)
		})
		const onCancel = ofThis(() => {
			end(null)
		})
		const onKey = (key: KeyboardEvent) => {
			if (key.key === 'Escape' && wasDragged) end(null)
		}
		addEventListener('pointermove', onMove)
		addEventListener('pointerup', onUp)
		addEventListener('pointercancel', onCancel)
		addEventListener('keydown', onKey)
		stop = () => {
			stop = null
			cancelAnimationFrame(frame)
			removeEventListener('pointermove', onMove)
			removeEventListener('pointerup', onUp)
			removeEventListener('pointercancel', onCancel)
			removeEventListener('keydown', onKey)
		}
	}
	/** For the button's click, before what it does: stops the one a drag ends with. */
	const onClick = (event: MouseEvent) => {
		// A click from the keys has no press.
		if (!wasDragged || event.detail === 0) return
		event.preventDefault()
		event.stopPropagation()
	}
	onUnmounted(() => stop?.())
	return { onPress, onClick }
}
