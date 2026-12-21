// From api/: pnpm test, which builds dist/ first. The database's copy of the spec's names (T-206):
// only migrations write it, each release's adding its names and removing none. A new site's
// migrations give it every name the code has, of each kind a theme's rows point at, so a release
// that forgets its migration fails here; and the seed leaves the copy alone, so a name the code no
// longer has stays for the themes made before.
import { drizzle } from 'drizzle-orm/d1'
import { getTableConfig, SQLiteTable } from 'drizzle-orm/sqlite-core'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RELEASE_NAMES } from '../dist/domain/releaseNames.js'
import { seed } from '../dist/domain/seed.js'
import * as themeTables from '../dist/schemas/theme.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'

const { classVocabulary, cssProperties, designTokens, specParts, themeElements } = themeTables

// Each kind a theme's rows point at, with its table.
const COPIES = {
	class: classVocabulary,
	element: themeElements,
	property: cssProperties,
	token: designTokens,
	specPart: specParts,
}

test("the copies are every table a theme's rows point at by a name", () => {
	const pointedAt = new Set(
		Object.values(themeTables)
			.filter((table) => table instanceof SQLiteTable)
			.flatMap((table) => getTableConfig(table).foreignKeys)
			.map((key) => key.reference())
			.filter(
				({ foreignColumns }) =>
					foreignColumns.length === 1 && foreignColumns[0].name === 'name',
			)
			.map(({ foreignTable }) => getTableConfig(foreignTable).name),
	)
	const copies = Object.values(COPIES).map((table) => getTableConfig(table).name)
	assert.deepEqual([...pointedAt].sort(), copies.sort())
})

const namesIn = async (db, table) => (await db.select().from(table)).map(({ name }) => name)

test("a new site's migrations give the copy every name the code has, of each kind", async () => {
	const db = drizzle(createMemoryD1())
	for (const [kind, table] of Object.entries(COPIES)) {
		const copy = new Set(await namesIn(db, table))
		const missing = RELEASE_NAMES[kind].filter((name) => !copy.has(name))
		assert.deepEqual(missing, [], `${kind}: a release's migration adds the names it brings`)
	}
})

test('the copy holds names only', async () => {
	const db = drizzle(createMemoryD1())
	for (const table of Object.values(COPIES)) {
		const [row] = await db.select().from(table)
		assert.deepEqual(Object.keys(row), ['name'])
	}
})

test('a reseed leaves the copy alone: a name the code no longer has stays', async () => {
	const d1 = createMemoryD1()
	const db = drizzle(d1)
	await d1.prepare(`INSERT INTO design_tokens (name) VALUES ('--sf-gone')`).run()
	await d1.prepare(`INSERT INTO class_vocabulary (name) VALUES ('sf-gone')`).run()
	await seed(db)
	await seed(db)
	assert.ok((await namesIn(db, designTokens)).includes('--sf-gone'))
	assert.ok((await namesIn(db, classVocabulary)).includes('sf-gone'))
})
