// From api/: pnpm test, which builds dist/ first: the domain is read from it.
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { emitStylesheet } from '../dist/domain/generateCss.js'
import { seed } from '../dist/domain/seed.js'
import { readSiteDesign, themeSignature } from '../dist/domain/siteDesign.js'
import { loadThemeFile } from '../dist/domain/themeLoad.js'
import { listEnabledTokens } from '../dist/domain/themeTokens.js'
import { deleteTheme, listEnabledThemes, setEnabledThemes } from '../dist/domain/themes.js'
import { themeSettings, themes } from '../dist/schemas/theme.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'
import { platformMigrations } from '../scripts/migrations.mjs'

async function seeded() {
	const db = drizzle(createMemoryD1())
	await seed(db)
	const [root, dark] = await listEnabledThemes(db)
	return { db, root, dark }
}

const enabledIds = async (db) => (await listEnabledThemes(db)).map((t) => t.id)

// A theme with one token, so the stylesheet writes a block for it.
async function addTheme(db, name, activationClass) {
	const theme = {
		format: 1,
		id: crypto.randomUUID(),
		name,
		class: activationClass,
		version: '1.0.0',
		tokens: {
			'--sf-primary': {
				value: { colorSpace: 'srgb', components: [0.1, 0.2, 0.3], alpha: 1 },
			},
		},
	}
	await loadThemeFile(db, theme)
	return theme
}

test('the seed enables Root and Dark, in that order', async () => {
	const { db, root, dark } = await seeded()
	assert.deepEqual(
		[root, dark].map((t) => t.name),
		['Root', 'Dark'],
	)
	assert.equal((await listEnabledThemes(db)).length, 2)
})

test('a new theme is installed, not enabled, and writes no CSS', async () => {
	const { db } = await seeded()
	await addTheme(db, 'Sea', 'theme-sea')
	assert.equal((await listEnabledThemes(db)).length, 2)
	assert.doesNotMatch(emitStylesheet(await readSiteDesign(db)), /theme-sea/)
})

test('the stylesheet follows the list: the first for the whole page, the rest in order', async () => {
	const { db, root, dark } = await seeded()
	const sea = await addTheme(db, 'Sea', 'theme-sea')

	await setEnabledThemes(db, [root.id, sea.id, dark.id])
	const css = emitStylesheet(await readSiteDesign(db))
	// Each theme's first scope is its tokens.
	const at = (theme) => css.search(new RegExp(`@scope \\(${theme}\\)`))
	assert.ok(at(':root, \\.theme-root') >= 0)
	assert.ok(at(':root, \\.theme-root') < at('\\.theme-sea'))
	assert.ok(at('\\.theme-sea') < at('\\.theme-dark'))

	await setEnabledThemes(db, [root.id])
	const fewer = emitStylesheet(await readSiteDesign(db))
	assert.doesNotMatch(fewer, /theme-dark|theme-sea/)
})

test('the main theme applies to the whole page and inside its class; any theme can be it', async () => {
	const { db, root, dark } = await seeded()
	const css = emitStylesheet(await readSiteDesign(db))
	assert.match(css, /@scope \(:root, \.theme-root\) \{/)
	// The main theme's class starts afresh: the others stop there.
	assert.match(css, /@scope \(\.theme-dark\) to \(\.theme-root\) \{/)

	await setEnabledThemes(db, [dark.id, root.id])
	const darkFirst = emitStylesheet(await readSiteDesign(db))
	assert.match(darkFirst, /@scope \(:root, \.theme-dark\) \{/)
	assert.match(darkFirst, /@scope \(\.theme-root\) to \(\.theme-dark\) \{/)
	assert.doesNotMatch(darkFirst, /@scope \(:root, \.theme-root\)/)
})

test('a token only a later theme sets makes classes and editor options, once', async () => {
	const { db, root, dark } = await seeded()
	// Written in the tables, as nothing edits a theme's tokens there yet.
	await db
		.delete(themeSettings)
		.where(
			and(eq(themeSettings.themeId, root.id), eq(themeSettings.tokenName, '--sf-spacing-xl')),
		)
	assert.doesNotMatch(emitStylesheet(await readSiteDesign(db)), /\.sf-gap-xl /)

	await db.insert(themeSettings).values({
		id: crypto.randomUUID(),
		themeId: dark.id,
		tokenName: '--sf-spacing-xl',
		value: JSON.stringify({ value: 3, unit: 'rem' }),
	})
	const css = emitStylesheet(await readSiteDesign(db))
	assert.equal(css.match(/\.sf-gap-xl \{/g)?.length, 1)
	// The main theme unsets it, so the main theme's class starts afresh.
	const main = css.slice(css.indexOf('@scope (:root, .theme-root) {\n\t:where(:scope'))
	assert.match(main.slice(0, main.indexOf('\n}')), /--sf-spacing-xl: initial;/)
	const tokens = await listEnabledTokens(db)
	assert.equal(tokens.find((t) => t.name === '--sf-spacing-xl')?.value, '3rem')
	// One a name: the first theme in the list that sets it gives the value.
	assert.equal(new Set(tokens.map((t) => t.name)).size, tokens.length)
	// Root, first, and Dark both set the page's surface: Root's is given.
	const surface = tokens.find((t) => t.name === '--sf-surface_page')
	assert.equal(surface?.value, 'var(--sf-surface-2)')
})

test('a reorder changes the stylesheet cache key', async () => {
	const { db, root, dark } = await seeded()
	const sea = await addTheme(db, 'Sea', 'theme-sea')
	await setEnabledThemes(db, [root.id, dark.id, sea.id])
	const before = await themeSignature(db)
	await setEnabledThemes(db, [root.id, sea.id, dark.id])
	assert.notEqual(await themeSignature(db), before)
})

test('the list refuses empty, repeated, unknown and shared-class lists, and changes nothing', async () => {
	const { db, root, dark } = await seeded()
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
	// The column allows a theme with no class; the list doesn't, even as the main theme.
	await db.insert(themes).values({ id: 'classless', name: 'Classless', activationClass: null })
	await assert.rejects(setEnabledThemes(db, ['classless']), /has no class/)
	assert.deepEqual(await enabledIds(db), before)

	// Installed themes may share a class: a new version of Dark swaps in for the old one.
	await setEnabledThemes(db, [root.id, darkAgain.id])
	assert.deepEqual(await enabledIds(db), [root.id, darkAgain.id])
})

test('a child theme is refused without its parent, and nothing changes', async () => {
	const { db, root, dark } = await seeded()
	const before = await enabledIds(db)
	await assert.rejects(setEnabledThemes(db, [dark.id]), /Dark needs its parent, Root, enabled/)
	assert.deepEqual(await enabledIds(db), before)
	// Anywhere in the list will do.
	await setEnabledThemes(db, [dark.id, root.id])
	assert.deepEqual(await enabledIds(db), [dark.id, root.id])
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
	// Read in SQL: the app's code follows the newest tables, which later migrations make.
	const { results } = await d1
		.prepare(
			'SELECT name FROM enabled_themes JOIN themes ON themes.id = theme_id ORDER BY position',
		)
		.all()
	assert.deepEqual(
		results.map((row) => row.name),
		['Root', 'Dark', 'Pink'],
	)
})

test('the migration gives Root its class, and keeps one a site gave it', async () => {
	const migrations = platformMigrations()
	const at = migrations.findIndex((m) => m.path.includes('_root_theme_class/'))
	const rootId = '01000000-0000-7000-8000-000000000000'
	for (const [before, after] of [
		[null, 'theme-root'],
		['theme-own', 'theme-own'],
	]) {
		const d1 = createMemoryD1(migrations.slice(0, at))
		await d1
			.prepare(
				'INSERT INTO themes (id, name, activation_class, created_at, updated_at) VALUES (?, ?, ?, 0, 0)',
			)
			.bind(rootId, 'Root', before)
			.run()
		await d1.exec(readFileSync(migrations[at].file, 'utf8'))
		const row = await d1.prepare('SELECT activation_class FROM themes').first()
		assert.equal(row.activation_class, after)
	}
})
