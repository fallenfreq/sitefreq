// From api/: pnpm test, which builds dist/ first: the server is read from it.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { siteDesign, stylesheetPieces } from '../dist/schemas/siteDesign.js'
import { stylesheet } from '../dist/server/stylesheet.js'

// The address sends the stored stylesheet. Cloudflare's edge cache stands in as an empty one that
// keeps nothing, so every request reads the database.
globalThis.caches = { default: { match: async () => undefined, put: async () => undefined } }

const ADDRESS = 'http://localhost/styles/sf-system'
const get = (d1, headers = {}) => stylesheet(new Request(ADDRESS, { headers }), d1, () => undefined)

async function stored(pieces, hash) {
	const d1 = createMemoryD1()
	const db = drizzle(d1)
	await db.update(siteDesign).set({ madeFromVersion: 1, version: 2, stylesheetHash: hash })
	await db.insert(stylesheetPieces).values(pieces.map((css, position) => ({ position, css })))
	return d1
}

test('sends the pieces joined in order, tagged with the stored hash', async () => {
	// Inserted out of order: the order is the pieces' positions.
	const d1 = createMemoryD1()
	const db = drizzle(d1)
	await db.update(siteDesign).set({ madeFromVersion: 1, version: 2, stylesheetHash: 'abc123' })
	await db.insert(stylesheetPieces).values([
		{ position: 1, css: '.b {}' },
		{ position: 0, css: '.a {} ' },
	])
	const response = await get(d1)
	assert.equal(response.status, 200)
	assert.equal(await response.text(), '.a {} .b {}')
	assert.equal(response.headers.get('ETag'), '"abc123"')
	assert.equal(response.headers.get('Content-Type'), 'text/css; charset=utf-8')
	assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff')
})

test('a request that already has it is told it has not changed', async () => {
	const d1 = await stored(['.a {}'], 'abc123')
	const response = await get(d1, { 'If-None-Match': 'W/"abc123"' })
	assert.equal(response.status, 304)
	assert.equal(response.headers.get('ETag'), '"abc123"')
})

test('with none stored, it answers an error', async () => {
	const response = await get(createMemoryD1())
	assert.equal(response.status, 500)
	assert.match(await response.text(), /none stored/)
	assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff')
})
