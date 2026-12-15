// From api/: pnpm test, which builds dist/ first: the domain is read from it.
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { emitStylesheet, themeSignature } from '../dist/domain/generateCss.js'
import { seed } from '../dist/domain/seed.js'
import { setToken } from '../dist/domain/themeTokens.js'
import {
	createTheme,
	deleteTheme,
	listEnabledThemes,
	setEnabledThemes,
} from '../dist/domain/themes.js'
import { themes } from '../dist/schemas/theme.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'
import { platformMigrations } from '../scripts/migrations.mjs'

async function seeded() {
	const db = drizzle(createMemoryD1())
	await seed(db)
	const [root, dark, pink] = await listEnabledThemes(db)
	return { db, root, dark, pink }
}

const enabledIds = async (db) => (await listEnabledThemes(db)).map((t) => t.id)

// A theme with one token, so the stylesheet writes a block for it.
async function addTheme(db, name, activationClass) {
	const theme = await createTheme(db, { name, activationClass })
	await setToken(db, { themeId: theme.id, name: '--sf-primary', value: '1 2 3' })
	return theme
}

test('the seed enables Root, Dark and Pink, in that order', async () => {
	const { db, root, dark, pink } = await seeded()
	assert.deepEqual(
		[root, dark, pink].map((t) => t.name),
		['Root', 'Dark', 'Pink'],
	)
	assert.equal((await listEnabledThemes(db)).length, 3)
})

test('a new theme is installed, not enabled, and writes no CSS', async () => {
	const { db } = await seeded()
	await addTheme(db, 'Sea', 'theme-sea')
	assert.equal((await listEnabledThemes(db)).length, 3)
	assert.doesNotMatch(await emitStylesheet(db), /theme-sea/)
})

test('the stylesheet follows the list: the first for the whole page, the rest in order', async () => {
	const { db, root, dark, pink } = await seeded()
	const sea = await addTheme(db, 'Sea', 'theme-sea')

	await setEnabledThemes(db, [root.id, sea.id, pink.id, dark.id])
	const css = await emitStylesheet(db)
	const at = (selector) => css.indexOf(`${selector} {`)
	assert.ok(at(':root') >= 0)
	assert.ok(at(':root') < at('.theme-sea'))
	assert.ok(at('.theme-sea') < at('.theme-pink'))
	assert.ok(at('.theme-pink') < at('.theme-dark'))
	// Dark's rules are scoped to its class, after Pink's tokens.
	assert.match(css, /@scope \(\.theme-dark\)/)

	await setEnabledThemes(db, [root.id, pink.id])
	const fewer = await emitStylesheet(db)
	assert.doesNotMatch(fewer, /theme-dark|theme-sea/)
})

test('a reorder changes the stylesheet cache key', async () => {
	const { db, root, dark, pink } = await seeded()
	const before = await themeSignature(db)
	await setEnabledThemes(db, [root.id, pink.id, dark.id])
	assert.notEqual(await themeSignature(db), before)
})

test('the list refuses empty, repeated, unknown and shared-class lists, and changes nothing', async () => {
	const { db, root, dark, pink } = await seeded()
	const before = await enabledIds(db)
	const darkAgain = await addTheme(db, 'Dark 2', 'theme-dark')

	await assert.rejects(setEnabledThemes(db, []), /At least one theme/)
	await assert.rejects(setEnabledThemes(db, [root.id, dark.id, dark.id]), /more than once/)
	await assert.rejects(
		setEnabledThemes(db, [root.id, '01000000-0000-7000-8000-0000000000ff']),
		/not found/,
	)
	await assert.rejects(
		setEnabledThemes(db, [root.id, dark.id, darkAgain.id]),
		/Two enabled themes have the class "theme-dark"/,
	)
	// Root has no class, so only the main theme's place takes it.
	await assert.rejects(setEnabledThemes(db, [dark.id, root.id]), /can only be the main theme/)
	assert.deepEqual(await enabledIds(db), before)

	// Installed themes may share a class: a new version of Dark swaps in for the old one.
	await setEnabledThemes(db, [root.id, darkAgain.id, pink.id])
	assert.deepEqual(await enabledIds(db), [root.id, darkAgain.id, pink.id])
})

test('an enabled theme cannot be deleted; once off, it can', async () => {
	const { db, root, dark } = await seeded()
	await assert.rejects(deleteTheme(db, dark.id), /enabled theme can't be deleted/)
	// The database refuses it too, whatever code deletes it.
	await assert.rejects(db.delete(themes).where(eq(themes.id, dark.id)), (error) =>
		/FOREIGN KEY constraint failed/.test(String(error.cause)),
	)
	await setEnabledThemes(db, [root.id])
	await deleteTheme(db, dark.id)
	assert.deepEqual(await enabledIds(db), [root.id])
})

test('the migration enables every installed theme in the order the stylesheet used before', async () => {
	const migrations = platformMigrations()
	const at = migrations.findIndex((m) => m.path.includes('_enabled_themes/'))
	const d1 = createMemoryD1(migrations.slice(0, at))
	// The flagged root first, then by name, whatever order they were added in.
	for (const [id, name, isRoot, activationClass] of [
		['c', 'Pink', 0, 'theme-pink'],
		['a', 'Root', 1, null],
		['b', 'Dark', 0, 'theme-dark'],
	])
		await d1
			.prepare(
				'INSERT INTO themes (id, name, is_root, activation_class, created_at, updated_at) VALUES (?, ?, ?, ?, 0, 0)',
			)
			.bind(id, name, isRoot, activationClass)
			.run()
	await d1.exec(readFileSync(migrations[at].file, 'utf8'))
	assert.deepEqual(
		(await listEnabledThemes(drizzle(d1))).map((t) => t.name),
		['Root', 'Dark', 'Pink'],
	)
})
