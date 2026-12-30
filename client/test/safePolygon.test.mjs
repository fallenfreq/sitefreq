// From client/: pnpm test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { safePolygon } from '../src/safePolygon/safePolygon.ts'

// A block 600px wide, and a 44px handle 10px above its top-left corner, as the editor's.
const box = (left, top, right, bottom) => ({
	left,
	top,
	right,
	bottom,
	width: right - left,
	height: bottom - top,
})
const area = (rect) => {
	const node = {}
	return { node, contains: (other) => other === node, getBoundingClientRect: () => rect }
}
const block = area(box(100, 300, 700, 340))
const handle = area(box(100, 246, 144, 290))
const nothing = {}

// Left from the last point inside the block, heading for the handle.
const leave = (from = [400, 305]) => {
	const closed = { count: 0 }
	const onMove = safePolygon()({
		x: from[0],
		y: from[1],
		side: 'top',
		source: block,
		target: handle,
		onClose: () => closed.count++,
	})
	const move = (x, y, over = nothing) => onMove({ clientX: x, clientY: y, target: over })
	return { closed, move, cancel: onMove.cancel }
}

// On the straight line from (400, 305) to the handle's middle, above the block.
const onTheWay = [
	[316.6, 293.9],
	[233.2, 282.8],
]

test('heading for the target, inside the triangle, keeps it, and so does landing on it', async () => {
	const { closed, move } = leave()
	for (const [x, y] of onTheWay) move(x, y)
	move(122, 268, handle.node)
	await wait(60)
	assert.equal(closed.count, 0)
})

test('outside the triangle, it closes at once', () => {
	const { closed, move } = leave()
	move(600, 280)
	assert.equal(closed.count, 1)
})

// Sooner than a rest's 40 ms, but 1px in 25 ms.
test('slower than 0.1 px a millisecond, it closes', async () => {
	const { closed, move } = leave()
	move(...onTheWay[0])
	await wait(25)
	assert.equal(closed.count, 0)
	move(onTheWay[0][0] - 1, onTheWay[0][1])
	assert.equal(closed.count, 1)
})

test('resting on the way, it closes after 40 ms; moving on in time keeps it', async () => {
	const { closed, move } = leave()
	move(...onTheWay[0])
	await wait(10)
	move(...onTheWay[1])
	assert.equal(closed.count, 0)
	await wait(60)
	assert.equal(closed.count, 1)
})

test('stopping a waiting close keeps it', async () => {
	const { closed, move, cancel } = leave()
	move(...onTheWay[0])
	cancel()
	await wait(60)
	assert.equal(closed.count, 0)
})

test('left from the far side, it closes', () => {
	const { closed, move } = leave([400, 339.5])
	move(400, 345)
	assert.equal(closed.count, 1)
})

test('in the gap straight under the target, it stays, resting too', async () => {
	const { closed, move } = leave()
	move(120, 295)
	await wait(60)
	assert.equal(closed.count, 0)
})

test('once landed, leaving the target anywhere but its own box closes, the triangle too', () => {
	const { closed, move } = leave()
	move(122, 268, handle.node)
	move(...onTheWay[1])
	assert.equal(closed.count, 1)
})
