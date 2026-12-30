// From Floating UI's safePolygon (see safePolygon.ts for the source and its licence).

export type Point = readonly [x: number, y: number]

export type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'>

/** Whether a point is inside a polygon (ray casting). */
export function isPointInPolygon([x, y]: Point, polygon: readonly Point[]): boolean {
	let isInside = false
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const [xi, yi] = polygon[i] ?? [0, 0]
		const [xj, yj] = polygon[j] ?? [0, 0]
		const intersect = yi >= y !== yj >= y && x <= ((xj - xi) * (y - yi)) / (yj - yi) + xi
		if (intersect) isInside = !isInside
	}
	return isInside
}

/** Whether a point is inside a box, its edges included. */
export function isInside([x, y]: Point, box: Box): boolean {
	return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
}
