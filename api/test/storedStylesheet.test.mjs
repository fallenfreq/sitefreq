// From api/: node --test 'test/*.test.mjs'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cutIntoPieces, stylesheetHash } from '../dist/domain/storedStylesheet.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { MAX_PIECE_BYTES, stylesheetPieces } from '../dist/schemas/siteDesign.js'

const bytes = (text) => Buffer.byteLength(text)

test('pieces are at most the size the table takes, and join back to the stylesheet', async () => {
	const css = `.a { color: red; }\n`.repeat(12_000)
	const pieces = cutIntoPieces(css)
	assert.equal(pieces.join(''), css)
	assert.ok(pieces.length > 1)
	assert.ok(pieces.every((piece) => bytes(piece) <= MAX_PIECE_BYTES))
	const db = drizzle(createMemoryD1())
	await db
		.insert(stylesheetPieces)
		.values(pieces.map((piece, position) => ({ position, css: piece })))
	await assert.rejects(
		db
			.insert(stylesheetPieces)
			.values({ position: pieces.length, css: 'a'.repeat(MAX_PIECE_BYTES + 1) }),
	)
})

test('a cut never splits a character', () => {
	// '→' is three bytes: the limit falls inside it, so the first piece stops before it.
	const css = `${'a'.repeat(MAX_PIECE_BYTES - 1)}→${'b'.repeat(10)}`
	const pieces = cutIntoPieces(css)
	assert.deepEqual(pieces, ['a'.repeat(MAX_PIECE_BYTES - 1), `→${'b'.repeat(10)}`])
})

test('a byte-order mark starting a piece is kept', () => {
	const css = `${'a'.repeat(MAX_PIECE_BYTES)}\uFEFF.b {}`
	assert.equal(cutIntoPieces(css).join(''), css)
})

test('a stylesheet that fits is one piece, and none is no pieces', () => {
	assert.deepEqual(cutIntoPieces('.a {}'), ['.a {}'])
	assert.deepEqual(cutIntoPieces(''), [])
})

test('the hash is the stylesheet’s SHA-1 in hex', async () => {
	assert.equal(await stylesheetHash('abc'), 'a9993e364706816aba3e25717850c26c9cd0d89d')
})
