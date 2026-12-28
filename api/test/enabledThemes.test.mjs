// From api/: pnpm test, which builds dist/ first: the domain is read from it.
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import semver from 'semver'
import { seed } from '../dist/domain/seed.js'
import { readSiteDesign } from '../dist/domain/siteDesign.js'
import { buildStylesheet } from '../dist/domain/stylesheetBuilder.js'
import { themeFile } from '../dist/domain/themeFile.js'
import { listEnabledThemes, setEnabledThemes } from '../dist/domain/themes.js'
import { applyMigration, createMemoryD1 } from '../dist/node/d1Memory.js'
import { platformMigrations } from '../dist/node/migrations.js'
import { themeReleases, themeSettings, themes } from '../dist/schemas/theme.js'
import { LAST_CHANGE_FOR_THEMES } from '../dist/version.js'
import { dark as darkFile, root as rootFile, storeFile } from './themeFiles.mjs'

async function seeded() {
	const db = drizzle(createMemoryD1())
	await seed(db)
	const [root, dark] = await listEnabledThemes(db)
	return { db, root, dark }
}

const enabledIds = async (db) => (await listEnabledThemes(db)).map((t) => t.releaseId)
// The stylesheet and its token list, built as every caller builds them.
const built = async (db) => buildStylesheet(await readSiteDesign(db))
const stylesheet = async (db) => (await built(db)).css

// A theme with one token, so the stylesheet writes a block for it; its release's id.
async function addTheme(db, name, activationClass, more = {}) {
	return storeFile(db, {
		engines: { sitefreq: `>=${LAST_CHANGE_FOR_THEMES}` },
		id: crypto.randomUUID(),
		name,
		class: activationClass,
		version: '1.0.0',
		tokens: {
			'--sf-primary': {
				value: { colorSpace: 'srgb', components: [0.1, 0.2, 0.3], alpha: 1 },
			},
		},
		...more,
	})
}

test('the seed enables Root and Dark, in that order', async () => {
	const { db, root, dark } = await seeded()
	assert.deepEqual(
		[root, dark].map(({ themeId, version, activationClass }) => ({
			themeId,
			version,
			activationClass,
		})),
		[
			{ themeId: rootFile.id, version: rootFile.version, activationClass: 'theme-root' },
			{ themeId: darkFile.id, version: darkFile.version, activationClass: 'theme-dark' },
		],
	)
	assert.equal((await listEnabledThemes(db)).length, 2)
})

test('a new theme is installed, not enabled, and writes no CSS', async () => {
	const { db } = await seeded()
	await addTheme(db, 'Sea', 'theme-sea')
	assert.equal((await listEnabledThemes(db)).length, 2)
	assert.doesNotMatch(await stylesheet(db), /theme-sea/)
})

test('the stylesheet follows the list: the first for the whole page, the rest in order', async () => {
	const { db, root, dark } = await seeded()
	const sea = await addTheme(db, 'Sea', 'theme-sea')

	await setEnabledThemes(db, { releaseIds: [root.releaseId, sea, dark.releaseId], modes: {} })
	const css = await stylesheet(db)
	// Each theme's first scope is its tokens.
	const at = (theme) => css.search(new RegExp(`@scope \\(${theme}\\)`))
	assert.ok(at(':root, \\.theme-root') >= 0)
	assert.ok(at(':root, \\.theme-root') < at('\\.theme-sea'))
	assert.ok(at('\\.theme-sea') < at('\\.theme-dark'))

	await setEnabledThemes(db, { releaseIds: [root.releaseId], modes: {} })
	const fewer = await stylesheet(db)
	assert.doesNotMatch(fewer, /theme-dark|theme-sea/)
})

test('the main theme applies to the whole page and inside its class; any theme without a parent can be it', async () => {
	const { db, root, dark } = await seeded()
	const css = await stylesheet(db)
	assert.match(css, /@scope \(:root, \.theme-root\) \{/)
	// The main theme's class starts afresh: the others stop there.
	assert.match(css, /@scope \(\.theme-dark\) to \(\.theme-root\) \{/)

	const sea = await addTheme(db, 'Sea', 'theme-sea')
	await setEnabledThemes(db, { releaseIds: [sea, root.releaseId, dark.releaseId], modes: {} })
	const seaFirst = await stylesheet(db)
	assert.match(seaFirst, /@scope \(:root, \.theme-sea\) \{/)
	assert.match(seaFirst, /@scope \(\.theme-root\) to \(\.theme-sea\) \{/)
	assert.doesNotMatch(seaFirst, /@scope \(:root, \.theme-root\)/)
})

test('a token only a later theme sets makes classes and editor options, once', async () => {
	const { db, root, dark } = await seeded()
	// Written in the tables, as nothing edits a theme's tokens there yet.
	await db
		.delete(themeSettings)
		.where(
			and(
				eq(themeSettings.releaseId, root.releaseId),
				eq(themeSettings.tokenName, '--sf-spacing-xl'),
			),
		)
	assert.doesNotMatch(await stylesheet(db), /\.sf-gap-xl /)

	await db.insert(themeSettings).values({
		id: crypto.randomUUID(),
		releaseId: dark.releaseId,
		tokenName: '--sf-spacing-xl',
		value: JSON.stringify({ value: 3, unit: 'rem' }),
	})
	const { css, enabledTokens: tokens } = await built(db)
	assert.equal(css.match(/\.sf-gap-xl \{/g)?.length, 1)
	// The main theme unsets it, so the main theme's class starts afresh.
	const main = css.slice(css.indexOf('@scope (:root, .theme-root) {\n\t:where(:scope'))
	assert.match(main.slice(0, main.indexOf('\n}')), /--sf-spacing-xl: initial;/)
	assert.equal(tokens.find((t) => t.name === '--sf-spacing-xl')?.value, '3rem')
	// One a name: the first theme in the list that sets it gives the value.
	assert.equal(new Set(tokens.map((t) => t.name)).size, tokens.length)
	// Root, first, and Dark both set the page's surface: Root's is given.
	const surface = tokens.find((t) => t.name === '--sf-surface_page')
	assert.equal(surface?.value, 'var(--sf-surface-2)')
})

test('the list refuses empty, repeated, unknown and shared-class lists, and changes nothing', async () => {
	const { db, root, dark } = await seeded()
	const before = await enabledIds(db)
	const darkAgain = await addTheme(db, 'Dark 2', 'theme-dark')

	await assert.rejects(
		setEnabledThemes(db, { releaseIds: [], modes: {} }),
		/needs at least one theme on/,
	)
	await assert.rejects(
		setEnabledThemes(db, {
			releaseIds: [root.releaseId, dark.releaseId, dark.releaseId],
			modes: {},
		}),
		/Dark is in the list twice/,
	)
	await assert.rejects(
		setEnabledThemes(db, {
			releaseIds: [root.releaseId, '01000000-0000-7000-8000-0000000000ff'],
			modes: {},
		}),
		/isn't installed any more/,
	)
	await assert.rejects(
		setEnabledThemes(db, {
			releaseIds: [root.releaseId, dark.releaseId, darkAgain],
			modes: {},
		}),
		/Dark and Dark 2 have the same class, theme-dark, so only one of them can be on/,
	)
	// The column allows a release with no class; the list doesn't, even as the main theme.
	const classless = await addTheme(db, 'Classless', undefined, { tokens: undefined })
	await assert.rejects(
		setEnabledThemes(db, { releaseIds: [classless], modes: {} }),
		/Classless 1\.0\.0 has no class, so it can't be on/,
	)
	assert.deepEqual(await enabledIds(db), before)

	// Installed themes may share a class: another theme with Dark's class swaps in for it.
	await setEnabledThemes(db, { releaseIds: [root.releaseId, darkAgain], modes: {} })
	assert.deepEqual(await enabledIds(db), [root.releaseId, darkAgain])
})

test('a child theme is refused without its parent before it, and nothing changes', async () => {
	const { db, root, dark } = await seeded()
	const before = await enabledIds(db)
	for (const list of [[dark.releaseId], [dark.releaseId, root.releaseId]])
		await assert.rejects(
			setEnabledThemes(db, { releaseIds: list, modes: {} }),
			/Dark is built on Root, which must be on, before it in the list/,
		)
	assert.deepEqual(await enabledIds(db), before)
	// Anywhere before it will do.
	const sea = await addTheme(db, 'Sea', 'theme-sea')
	await setEnabledThemes(db, { releaseIds: [root.releaseId, sea, dark.releaseId], modes: {} })
	assert.deepEqual(await enabledIds(db), [root.releaseId, sea, dark.releaseId])
})

// Root's next versions, whatever this release of it is.
const NEXT_MINOR = semver.inc(rootFile.version, 'minor')
const NEXT_MAJOR = semver.inc(rootFile.version, 'major')
// Another release of Root: its version, and its contents marked by its note.
const rootRelease = (db, version) =>
	storeFile(db, themeFile.parse({ ...rootFile, version, note: `Root ${version}.` }))

test('two releases of one theme are refused, and nothing changes', async () => {
	const { db, root } = await seeded()
	const before = await enabledIds(db)
	const newer = await rootRelease(db, NEXT_MINOR)
	await assert.rejects(setEnabledThemes(db, { releaseIds: [root.releaseId, newer], modes: {} }), {
		message: `Root is in the list twice, at ${rootFile.version} and ${NEXT_MINOR}: a theme is on at one version`,
	})
	assert.deepEqual(await enabledIds(db), before)
})

test("a child is refused with its parent's release outside its range, naming both versions", async () => {
	const { db, dark } = await seeded()
	const before = await enabledIds(db)
	const major = await rootRelease(db, NEXT_MAJOR)
	await assert.rejects(setEnabledThemes(db, { releaseIds: [major, dark.releaseId], modes: {} }), {
		message: `Dark ${darkFile.version} works with Root ${darkFile.parent.versions}, not ${NEXT_MAJOR}`,
	})
	assert.deepEqual(await enabledIds(db), before)
})

test("a parent's release is swapped for another in its child's range", async () => {
	const { db, dark } = await seeded()
	const minor = await rootRelease(db, NEXT_MINOR)
	await setEnabledThemes(db, { releaseIds: [minor, dark.releaseId], modes: {} })
	assert.deepEqual(await enabledIds(db), [minor, dark.releaseId])
	assert.match(await stylesheet(db), /@scope \(:root, \.theme-root\) \{/)
})

test('a release that is on, and a parent with a child installed, cannot be deleted', async () => {
	const { db, root, dark } = await seeded()
	const refused = (error) => /FOREIGN KEY constraint failed/.test(String(error.cause))
	await assert.rejects(
		db.delete(themeReleases).where(eq(themeReleases.id, dark.releaseId)),
		refused,
	)
	await setEnabledThemes(db, { releaseIds: [root.releaseId], modes: {} })
	// Off, Dark goes; Root, with Dark installed, still can't.
	await assert.rejects(db.delete(themes).where(eq(themes.id, root.themeId)), refused)
	await db.delete(themes).where(eq(themes.id, dark.themeId))
	assert.deepEqual(await enabledIds(db), [root.releaseId])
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
	await applyMigration(d1, migrations[at].file)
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
		await applyMigration(d1, migrations[at].file)
		const row = await d1.prepare('SELECT activation_class FROM themes').first()
		assert.equal(row.activation_class, after)
	}
})

test('the migration gives the themes already stored the Sitefreq versions from 1.0.0, as a design save', async () => {
	const migrations = platformMigrations()
	const at = migrations.findIndex((m) => m.path.includes('_themes_sitefreq_range/'))
	const d1 = createMemoryD1(migrations.slice(0, at))
	await d1
		.prepare(
			'INSERT INTO themes (id, name, activation_class, created_at, updated_at) VALUES (?, ?, ?, 0, 0)',
		)
		.bind('01000000-0000-7000-8000-000000000000', 'Root', 'theme-root')
		.run()
	const before = await d1.prepare('SELECT version FROM site_design').first('version')
	await applyMigration(d1, migrations[at].file)
	assert.equal(
		await d1.prepare('SELECT sitefreq_range FROM themes').first('sitefreq_range'),
		'>=1.0.0',
	)
	assert.deepEqual(
		{
			...(await d1
				.prepare('SELECT version, made_from_version, stylesheet_stamp FROM site_design')
				.first()),
		},
		{ version: before + 1, made_from_version: before, stylesheet_stamp: null },
	)
})

test('the migration keeps Dark as the dark theme where it is on and built on the main theme', async () => {
	const migrations = platformMigrations()
	const at = migrations.findIndex((m) => m.path.includes('_mode_themes/'))
	for (const [on, dark] of [
		[['root', 'dark'], 'dark'],
		[['root', 'other', 'dark'], 'dark'],
		[['root'], undefined],
		[['other', 'root', 'dark'], undefined],
	]) {
		const d1 = createMemoryD1(migrations.slice(0, at))
		for (const [id, parent] of [
			['root', null],
			['dark', 'root'],
			['other', null],
		]) {
			await d1
				.prepare('INSERT INTO themes (id, parent_theme_id, created_at) VALUES (?, ?, 0)')
				.bind(id, parent)
				.run()
			await d1
				.prepare(
					"INSERT INTO theme_releases (id, theme_id, version, name, activation_class, sitefreq_range, created_at) VALUES (?, ?, '1.0.0', ?, ?, '*', 0)",
				)
				.bind(`${id}-1`, id, id, `theme-${id}`)
				.run()
		}
		for (const [position, id] of on.entries())
			await d1
				.prepare(
					'INSERT INTO enabled_themes (theme_id, release_id, position) VALUES (?, ?, ?)',
				)
				.bind(id, `${id}-1`, position)
				.run()
		const before = await d1.prepare('SELECT version FROM site_design').first('version')
		await applyMigration(d1, migrations[at].file)
		const { results } = await d1.prepare('SELECT mode, theme_id FROM mode_themes').all()
		assert.deepEqual(
			results.map((row) => ({ ...row })),
			dark ? [{ mode: 'dark', theme_id: dark }] : [],
			on.join(),
		)
		assert.equal(
			await d1.prepare('SELECT version FROM site_design').first('version'),
			before + 1,
		)
	}
})

test("the migration to 0.x restates each release's Sitefreq versions, as a design save", async () => {
	const migrations = platformMigrations()
	const at = migrations.findIndex((m) => m.path.includes('_sitefreq_0x/'))
	const version = (d1) => d1.prepare('SELECT version FROM site_design').first('version')
	// A new site: no themes, nothing saved.
	const empty = createMemoryD1(migrations.slice(0, at))
	const emptyBefore = await version(empty)
	await applyMigration(empty, migrations[at].file)
	assert.equal(await version(empty), emptyBefore)

	const d1 = createMemoryD1(migrations.slice(0, at))
	await d1.exec("INSERT INTO themes (id, created_at) VALUES ('t', 0)")
	// Made before the last change for themes (4.0.0), on it, after it, and a major of two digits.
	const ranges = { '>=3.0.0': '>=0.0.0', '>=4.0.0': '>=0.1.0', '>=4.2.1': '>=0.1.0' }
	ranges['>=12.0.0'] = '>=0.1.0'
	for (const [index, range] of Object.keys(ranges).entries())
		await d1
			.prepare(
				"INSERT INTO theme_releases (id, theme_id, version, name, sitefreq_range, created_at) VALUES (?, 't', ?, 'Trial', ?, 0)",
			)
			.bind(range, `1.0.${index}`, range)
			.run()
	const before = await version(d1)
	await applyMigration(d1, migrations[at].file)
	const { results } = await d1.prepare('SELECT id, sitefreq_range FROM theme_releases').all()
	assert.deepEqual(Object.fromEntries(results.map((row) => [row.id, row.sitefreq_range])), ranges)
	assert.equal(await version(d1), before + 1)
})

test('the migration to releases empties the theme tables, keeps the names, and saves nothing', async () => {
	const migrations = platformMigrations()
	const at = migrations.findIndex((m) => m.path.includes('_theme_releases/'))
	const d1 = createMemoryD1(migrations.slice(0, at))
	// Themes as the tables held them before, as live's Root and Dark: on, one with a part and its
	// default, the other built on it and setting that part.
	for (const statement of [
		`INSERT INTO themes (id, name, activation_class, sitefreq_range, created_at, updated_at)
		 VALUES ('t', 'Root', 'theme-root', '>=1.0.0', 0, 0)`,
		"INSERT INTO enabled_themes (theme_id, position) VALUES ('t', 0)",
		`INSERT INTO parts (id, theme_id, name, label, value_type, passes_down, worked_out)
		 VALUES ('p', 't', 'glow', 'Glow', '<length>', 0, 0)`,
		"INSERT INTO theme_settings (id, theme_id, part_id, value) VALUES ('s', 't', 'p', '1')",
		`INSERT INTO themes (id, name, activation_class, parent_theme_id, sitefreq_range, created_at, updated_at)
		 VALUES ('c', 'Dark', 'theme-dark', 't', '>=1.0.0', 0, 0)`,
		"INSERT INTO enabled_themes (theme_id, position) VALUES ('c', 1)",
		"INSERT INTO theme_settings (id, theme_id, part_id, value) VALUES ('d', 'c', 'p', '2')",
	])
		await d1.exec(statement)
	const count = (table) => d1.prepare(`SELECT count(*) AS n FROM ${table}`).first('n')
	const names = await count('css_properties')
	const before = await d1.prepare('SELECT version FROM site_design').first('version')
	await applyMigration(d1, migrations[at].file)
	for (const table of [
		'themes',
		'theme_releases',
		'enabled_themes',
		'parts',
		'theme_rules',
		'theme_settings',
	])
		assert.equal(await count(table), 0, table)
	assert.equal(await count('css_properties'), names)
	assert.equal(await d1.prepare('SELECT version FROM site_design').first('version'), before)
})
