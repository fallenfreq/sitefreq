// From api/: node --test 'test/*.test.mjs'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { siteDesign, stylesheetPieces } from '../dist/schemas/siteDesign.js'

// The design record's guard (its migration, `…_site_design_saves_in_order`): a design save is one
// batch that updates the record first, and a refused update drops the whole batch.

const TAB_A = '00000000-0000-4000-8000-00000000000a'
const TAB_B = '00000000-0000-4000-8000-00000000000b'

const record = (db) => db.select().from(siteDesign).get()
const pieces = async (db) => (await db.select().from(stylesheetPieces)).map(({ css }) => css)

// A design save: the record, then a piece standing for what the save changes.
const save = (db, { from, to, tab, css }) =>
	db.batch([
		db.update(siteDesign).set({ madeFromVersion: from, version: to, savedFrom: tab }),
		db.insert(stylesheetPieces).values({ position: to, css }),
	])

// What the database said, which Drizzle keeps as the error's cause.
const saying = (pattern) => (error) => pattern.test(error.cause?.message ?? error.message)
const refused = saying(/saved somewhere else after you opened it/)

test('every site has the record, at version 1, saved by no tab', async () => {
	const db = drizzle(createMemoryD1())
	assert.deepEqual(await record(db), {
		id: 1,
		version: 1,
		savedFrom: null,
		madeFromVersion: 0,
		stylesheetStamp: null,
		stylesheetHash: null,
		enabledTokens: null,
		publishedThemes: null,
		stylesheetWarnings: null,
		buildStop: null,
	})
})

test('a save made from the version the design is at is taken', async () => {
	const db = drizzle(createMemoryD1())
	await save(db, { from: 1, to: 2, tab: TAB_A, css: 'a' })
	assert.equal((await record(db)).version, 2)
	assert.deepEqual(await pieces(db), ['a'])
})

test("a tab that didn't save last, saving from an older version, is refused, and none of its save lands", async () => {
	const db = drizzle(createMemoryD1())
	await save(db, { from: 1, to: 2, tab: TAB_A, css: 'a' })
	await assert.rejects(save(db, { from: 1, to: 2, tab: TAB_B, css: 'b' }), refused)
	const { version, savedFrom } = await record(db)
	assert.deepEqual({ version, savedFrom }, { version: 2, savedFrom: TAB_A })
	assert.deepEqual(await pieces(db), ['a'])
})

test('the tab that saved last may save again before hearing back: a higher version is taken', async () => {
	const db = drizzle(createMemoryD1())
	await save(db, { from: 1, to: 2, tab: TAB_A, css: 'a' })
	await save(db, { from: 1, to: 3, tab: TAB_A, css: 'b' })
	assert.equal((await record(db)).version, 3)
})

test("the same tab's older save arriving late, or a save repeated, is refused", async () => {
	const db = drizzle(createMemoryD1())
	await save(db, { from: 1, to: 3, tab: TAB_A, css: 'a' })
	await assert.rejects(save(db, { from: 1, to: 2, tab: TAB_A, css: 'b' }), refused)
	await assert.rejects(save(db, { from: 1, to: 3, tab: TAB_A, css: 'c' }), refused)
	assert.deepEqual(await pieces(db), ['a'])
})

test('a command saves from the version the design is at, with no tab, so every open tab is refused', async () => {
	const db = drizzle(createMemoryD1())
	await save(db, { from: 1, to: 2, tab: TAB_A, css: 'a' })
	await save(db, { from: 2, to: 3, tab: null, css: 'b' })
	await assert.rejects(save(db, { from: 2, to: 4, tab: TAB_A, css: 'c' }), refused)
	// Nor does a command's save from an older version go through.
	await assert.rejects(save(db, { from: 2, to: 4, tab: null, css: 'd' }), refused)
	assert.deepEqual(await pieces(db), ['a', 'b'])
})

test('the record is the only one and is never deleted', async () => {
	const db = drizzle(createMemoryD1())
	await assert.rejects(db.insert(siteDesign).values({ id: 2 }), saying(/site_design_one_row/))
	await assert.rejects(db.delete(siteDesign), saying(/never deleted/))
	assert.equal((await db.select().from(siteDesign)).length, 1)
})

test('a piece of the stylesheet is at most 50,000 bytes', async () => {
	const db = drizzle(createMemoryD1())
	await db.insert(stylesheetPieces).values({ position: 1, css: 'a'.repeat(50_000) })
	// Bytes, not characters: 25,001 two-byte characters are 50,002 bytes.
	await assert.rejects(
		db.insert(stylesheetPieces).values({ position: 2, css: 'é'.repeat(25_001) }),
		saying(/stylesheet_pieces_size/),
	)
})
