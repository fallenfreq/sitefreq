// Floating UI's safePolygon, its rules and numbers unchanged: keeps a floating box while the
// pointer heads for it from the box it belongs to. Ported from
// https://github.com/floating-ui/floating-ui/blob/73c1f762/packages/react/src/safePolygon.ts
// (2026-07-08), which ships only in Floating UI's React package. Its licence: LICENSE, beside this.
//
// Left out: its floating tree (nested floating boxes), `blockPointerEvents` (unused by the handler
// itself) and what runs only for a `mouseleave` event: this is given pointer moves alone. Floating
// UI makes a handler as the pointer leaves the box; so does the caller here, a new `safePolygon()`
// each time, as what it has seen (landed, the last move) is that leaving's.

import { isInside, isPointInPolygon, type Box, type Point } from './pointInPolygon'

export type Side = 'top' | 'bottom' | 'left' | 'right'

/** What a box needs to be for the handler: the page's elements are. */
export interface Area {
	contains(other: Node | null): boolean
	getBoundingClientRect(): Box
}

export interface SafePolygonOptions {
	/** How much wider the safe area is, in px. */
	buffer?: number
	/** Close when the pointer slows or stops on its way. */
	requireIntent?: boolean
}

export interface Leaving {
	/** Where the pointer left `source`. */
	x: number
	y: number
	/** The side of `source` that `target` is on. */
	side: Side
	/** What the pointer left. */
	source: Area
	/** What it's heading for. */
	target: Area
	onClose: () => void
}

/** A pointer move: where it is, and what it's over. */
export interface Move {
	clientX: number
	clientY: number
	target: Node | null
}

export interface SafePolygonHandler {
	(move: Move): void
	/** Stops a close that's waiting for the pointer to move again. */
	cancel(): void
}

export function safePolygon(options: SafePolygonOptions = {}) {
	const { buffer = 0.5, requireIntent = true } = options

	let timeout: ReturnType<typeof setTimeout> | undefined
	let hasLanded = false
	let lastX: number | null = null
	let lastY: number | null = null
	let lastCursorTime = performance.now()

	const clearCloseTimeout = () => {
		if (timeout !== undefined) clearTimeout(timeout)
		timeout = undefined
	}

	function getCursorSpeed(x: number, y: number): number | null {
		const currentTime = performance.now()
		const elapsedTime = currentTime - lastCursorTime

		if (lastX === null || lastY === null || elapsedTime === 0) {
			lastX = x
			lastY = y
			lastCursorTime = currentTime
			return null
		}

		const deltaX = x - lastX
		const deltaY = y - lastY
		const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY)
		const speed = distance / elapsedTime // px / ms

		lastX = x
		lastY = y
		lastCursorTime = currentTime

		return speed
	}

	return ({ x, y, side, source, target, onClose }: Leaving): SafePolygonHandler => {
		function close() {
			clearCloseTimeout()
			onClose()
		}

		const onMove = (move: Move) => {
			clearCloseTimeout()

			const { clientX, clientY } = move
			const clientPoint: Point = [clientX, clientY]
			const isOverFloatingEl = target.contains(move.target)
			const isOverReferenceEl = source.contains(move.target)
			const refRect = source.getBoundingClientRect()
			const rect = target.getBoundingClientRect()
			const cursorLeaveFromRight = x > rect.right - rect.width / 2
			const cursorLeaveFromBottom = y > rect.bottom - rect.height / 2
			const isOverReferenceRect = isInside(clientPoint, refRect)
			const isFloatingWider = rect.width > refRect.width
			const isFloatingTaller = rect.height > refRect.height
			const left = (isFloatingWider ? refRect : rect).left
			const right = (isFloatingWider ? refRect : rect).right
			const top = (isFloatingTaller ? refRect : rect).top
			const bottom = (isFloatingTaller ? refRect : rect).bottom

			if (isOverFloatingEl) {
				hasLanded = true
				return
			}

			if (isOverReferenceEl) {
				hasLanded = true
				return
			}

			// If the pointer is leaving from the opposite side, the "buffer" logic creates a point
			// where the floating element remains open, but should be ignored. A constant of 1 handles
			// floating point rounding errors.
			if (
				(side === 'top' && y >= refRect.bottom - 1)
				|| (side === 'bottom' && y <= refRect.top + 1)
				|| (side === 'left' && x >= refRect.right - 1)
				|| (side === 'right' && x <= refRect.left + 1)
			) {
				close()
				return
			}

			// Ignore when the cursor is within the rectangular trough between the two elements. Since
			// the triangle is created from the cursor point, which can start beyond the ref element's
			// edge, traversing back and forth from the ref to the floating element can cause it to
			// close. This ensures it always remains open in that case.
			let rectPoly: Point[] = []

			switch (side) {
				case 'top':
					rectPoly = [
						[left, refRect.top + 1],
						[left, rect.bottom - 1],
						[right, rect.bottom - 1],
						[right, refRect.top + 1],
					]
					break
				case 'bottom':
					rectPoly = [
						[left, rect.top + 1],
						[left, refRect.bottom - 1],
						[right, refRect.bottom - 1],
						[right, rect.top + 1],
					]
					break
				case 'left':
					rectPoly = [
						[rect.right - 1, bottom],
						[rect.right - 1, top],
						[refRect.left + 1, top],
						[refRect.left + 1, bottom],
					]
					break
				case 'right':
					rectPoly = [
						[refRect.right - 1, bottom],
						[refRect.right - 1, top],
						[rect.left + 1, top],
						[rect.left + 1, bottom],
					]
					break
			}

			function getPolygon([x, y]: Point): Point[] {
				switch (side) {
					case 'top': {
						const cursorPointOne: Point = [
							isFloatingWider
								? x + buffer / 2
								: cursorLeaveFromRight
									? x + buffer * 4
									: x - buffer * 4,
							y + buffer + 1,
						]
						const cursorPointTwo: Point = [
							isFloatingWider
								? x - buffer / 2
								: cursorLeaveFromRight
									? x + buffer * 4
									: x - buffer * 4,
							y + buffer + 1,
						]
						const commonPoints: [Point, Point] = [
							[
								rect.left,
								cursorLeaveFromRight
									? rect.bottom - buffer
									: isFloatingWider
										? rect.bottom - buffer
										: rect.top,
							],
							[
								rect.right,
								cursorLeaveFromRight
									? isFloatingWider
										? rect.bottom - buffer
										: rect.top
									: rect.bottom - buffer,
							],
						]

						return [cursorPointOne, cursorPointTwo, ...commonPoints]
					}
					case 'bottom': {
						const cursorPointOne: Point = [
							isFloatingWider
								? x + buffer / 2
								: cursorLeaveFromRight
									? x + buffer * 4
									: x - buffer * 4,
							y - buffer,
						]
						const cursorPointTwo: Point = [
							isFloatingWider
								? x - buffer / 2
								: cursorLeaveFromRight
									? x + buffer * 4
									: x - buffer * 4,
							y - buffer,
						]
						const commonPoints: [Point, Point] = [
							[
								rect.left,
								cursorLeaveFromRight
									? rect.top + buffer
									: isFloatingWider
										? rect.top + buffer
										: rect.bottom,
							],
							[
								rect.right,
								cursorLeaveFromRight
									? isFloatingWider
										? rect.top + buffer
										: rect.bottom
									: rect.top + buffer,
							],
						]

						return [cursorPointOne, cursorPointTwo, ...commonPoints]
					}
					case 'left': {
						const cursorPointOne: Point = [
							x + buffer + 1,
							isFloatingTaller
								? y + buffer / 2
								: cursorLeaveFromBottom
									? y + buffer * 4
									: y - buffer * 4,
						]
						const cursorPointTwo: Point = [
							x + buffer + 1,
							isFloatingTaller
								? y - buffer / 2
								: cursorLeaveFromBottom
									? y + buffer * 4
									: y - buffer * 4,
						]
						const commonPoints: [Point, Point] = [
							[
								cursorLeaveFromBottom
									? rect.right - buffer
									: isFloatingTaller
										? rect.right - buffer
										: rect.left,
								rect.top,
							],
							[
								cursorLeaveFromBottom
									? isFloatingTaller
										? rect.right - buffer
										: rect.left
									: rect.right - buffer,
								rect.bottom,
							],
						]

						return [...commonPoints, cursorPointOne, cursorPointTwo]
					}
					case 'right': {
						const cursorPointOne: Point = [
							x - buffer,
							isFloatingTaller
								? y + buffer / 2
								: cursorLeaveFromBottom
									? y + buffer * 4
									: y - buffer * 4,
						]
						const cursorPointTwo: Point = [
							x - buffer,
							isFloatingTaller
								? y - buffer / 2
								: cursorLeaveFromBottom
									? y + buffer * 4
									: y - buffer * 4,
						]
						const commonPoints: [Point, Point] = [
							[
								cursorLeaveFromBottom
									? rect.left + buffer
									: isFloatingTaller
										? rect.left + buffer
										: rect.right,
								rect.top,
							],
							[
								cursorLeaveFromBottom
									? isFloatingTaller
										? rect.left + buffer
										: rect.right
									: rect.left + buffer,
								rect.bottom,
							],
						]

						return [cursorPointOne, cursorPointTwo, ...commonPoints]
					}
				}
			}

			if (isPointInPolygon(clientPoint, rectPoly)) return

			if (hasLanded && !isOverReferenceRect) {
				close()
				return
			}

			if (requireIntent) {
				const cursorSpeed = getCursorSpeed(clientX, clientY)
				const cursorSpeedThreshold = 0.1
				if (cursorSpeed !== null && cursorSpeed < cursorSpeedThreshold) {
					close()
					return
				}
			}

			if (!isPointInPolygon(clientPoint, getPolygon([x, y]))) {
				close()
			} else if (!hasLanded && requireIntent) {
				timeout = setTimeout(close, 40)
			}
		}

		return Object.assign(onMove, { cancel: clearCloseTimeout })
	}
}
