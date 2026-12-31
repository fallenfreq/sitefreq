// From api/: pnpm test, which builds dist/ first: the commands' SQL is read from it.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
	DESIGN_MOVED_ON,
	readStoredStylesheet,
	storeStylesheet,
} from '../dist/domain/siteDesign.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { stylesheetSaveSql } from '../dist/node/sqlFile.js'
import { siteDesign, stylesheetPieces } from '../dist/schemas/siteDesign.js'

// The stylesheet a command stores (sitefreq-stylesheet, sitefreq-seed), as one SQL file: the same
// writes as an admin's save, refused as one when the design has moved on.

const BUILD = '1797689406521'
// Over one piece, with quotes to escape.
const BUILT = {
	css: `.a::before { content: "it's" }\n`.repeat(4000),
	enabledTokens: [{ name: '--sf-spacing-xl', value: '3rem', kind: 'length' }],
	publishedThemes: { on: ['theme-root'], light: 'theme-root' },
	warnings: { list: [], more: 0 },
}

// A new site's database, and the file applied to it as wrangler applies one: all or nothing.
function database() {
	const d1 = createMemoryD1()
	const apply = async (statements) => {
		try {
			await d1.exec(`BEGIN;\n${statements.join('\n')}\nCOMMIT;`)
		} catch (error) {
			await d1.exec('ROLLBACK')
			throw error
		}
	}
	return { db: drizzle(d1), apply }
}

const stored = async (db) => ({
	record: await db.select().from(siteDesign).get(),
	pieces: await db.select().from(stylesheetPieces).orderBy(stylesheetPieces.position),
})

test("stores what an admin's save of the same stylesheet stores", async () => {
	const save = { stamp: BUILD, madeFromVersion: 1 }
	const byCommand = database()
	await byCommand.apply(await stylesheetSaveSql(BUILT, save))
	const byAdmin = database()
	await storeStylesheet(byAdmin.db, { ...BUILT, ...save, savedFrom: null })

	const command = await stored(byCommand.db)
	assert.deepEqual(command, await stored(byAdmin.db))
	assert.ok(command.pieces.length > 1)
	assert.equal((await readStoredStylesheet(byCommand.db))?.css, BUILT.css)
	assert.equal(command.record.version, 2)
	assert.equal(command.record.stylesheetStamp, BUILD)
})

test('a design saved since it was read refuses the file, which stores nothing', async () => {
	const { db, apply } = database()
	await apply(await stylesheetSaveSql(BUILT, { stamp: BUILD, madeFromVersion: 1 }))
	const before = await stored(db)

	await assert.rejects(
		apply(
			await stylesheetSaveSql(
				{ ...BUILT, css: '.b {}' },
				{ stamp: 'next', madeFromVersion: 1 },
			),
		),
		(error) => error.message.includes(DESIGN_MOVED_ON),
	)
	assert.deepEqual(await stored(db), before)
})

test("the seed's is stored whatever version the design is at, with no stamp", async () => {
	const { db, apply } = database()
	await apply(await stylesheetSaveSql(BUILT, { stamp: BUILD, madeFromVersion: 1 }))
	await apply(await stylesheetSaveSql(BUILT, { stamp: null, madeFromVersion: 'current' }))

	const { record } = await stored(db)
	assert.equal(record.version, 3)
	assert.equal(record.madeFromVersion, 2)
	assert.equal(record.stylesheetStamp, null)
})
