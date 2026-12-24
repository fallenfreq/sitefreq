// From api/: pnpm test, which builds dist/ first. A release's rows read back from the database are
// the rows made from its file without one, so the build reads one shape either way (T-224); Root and
// Dark, loaded by the seed, make their files again (the order of rules and of a rule's classes
// aside, which isn't stored); a parent's parts and made properties are stored by name; and what the
// tables hold wrongly is that piece's fault, never the theme's.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import semver from 'semver'
import { seed } from '../dist/domain/seed.js'
import { shapeKey, shapeOfRule } from '../dist/domain/shapeKey.js'
import { themeFile } from '../dist/domain/themeFile.js'
import { themeFileOf } from '../dist/domain/themeFileOf.js'
import { loadThemeFile } from '../dist/domain/themeLoad.js'
import { themePieces } from '../dist/domain/themePieces.js'
import { readThemeRows } from '../dist/domain/themeRead.js'
import { themeRowsOf } from '../dist/domain/themeRows.js'
import { listEnabledThemes } from '../dist/domain/themes.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'
import { dark, root } from './themeFiles.mjs'

async function seeded() {
	const d1 = createMemoryD1()
	const db = drizzle(d1)
	await seed(db)
	const [rootRelease, darkRelease] = (await listEnabledThemes(db)).map(
		({ releaseId }) => releaseId,
	)
	return { d1, db, rootRelease, darkRelease }
}

const piecesOf = async (db, ids) => themePieces(await readThemeRows(db, ids), ids)

// The file as its rows give it back: rules in shape-key order, classes and made properties
// sorted; `$schema` is never stored.
function inStoredOrder({ $schema: _, rules, ...file }) {
	if (!rules) return file
	const sortedRule = (rule) => {
		const sorted = { ...rule, classes: rule.classes.toSorted() }
		for (const relation of ['inside', 'hasChild', 'has'])
			if (rule[relation]) sorted[relation] = rule[relation].toSorted()
		if (rule.makes) sorted.makes = rule.makes.toSorted()
		return sorted
	}
	const key = (rule) => shapeKey(shapeOfRule(rule))
	return {
		...file,
		rules: rules.map(sortedRule).toSorted((a, b) => (key(a) < key(b) ? -1 : 1)),
	}
}

// Each table's rows in one order, as a table keeps none.
const sortedRows = (rows) =>
	Object.fromEntries(
		Object.entries(rows).map(([table, list]) => [
			table,
			list.map((row) => JSON.stringify(row)).toSorted(),
		]),
	)

test("the rows made from Root's and Dark's files are the rows read back once they're written", async () => {
	// The same ids each time, so the two can be compared row for row.
	let next = 0
	const counted = () => `00000000-0000-4000-8000-${String(next++).padStart(12, '0')}`
	mock.method(crypto, 'randomUUID', counted)
	try {
		const db = drizzle(createMemoryD1())
		for (const file of [root, dark]) {
			const start = next
			const made = themeRowsOf(file)
			next = start
			const releaseId = await loadThemeFile(db, file)
			assert.equal(releaseId, made.releaseRows[0].id)
			assert.deepEqual(
				sortedRows(await readThemeRows(db, [releaseId])),
				sortedRows(made),
				file.name,
			)
		}
	} finally {
		mock.restoreAll()
	}
})

test("Root's and Dark's files are made again from what's stored, notes included", async () => {
	const { db, rootRelease, darkRelease } = await seeded()
	const [rootRead, darkRead] = (await piecesOf(db, [rootRelease, darkRelease])).map(themeFileOf)
	assert.deepEqual(rootRead, inStoredOrder(root))
	assert.deepEqual(darkRead, inStoredOrder(dark))
})

test('every kind of setting reads back as the file gave it, cleared ones included', async () => {
	// Root sets tokens, its parts (defaults, formulas, in rules), spec parts and properties; Dark,
	// its parent's parts for the whole theme and in rules. Each kind a rule may clear is cleared.
	const clearing = structuredClone(root)
	const rule = clearing.rules.find((r) => r.specParts && r.parts)
	const [specPart] = Object.keys(rule.specParts)
	const [part] = Object.keys(rule.parts)
	rule.specParts[specPart] = { value: null }
	rule.parts[part] = { value: null }
	const child = structuredClone(dark)
	const [parentPart] = Object.keys(child.rules[0].parentParts)
	child.rules[0].parentParts[parentPart] = { value: null }
	const files = [clearing, child].map((file) => themeFile.parse(file))

	// The names the themes' rows point at are the migrations'.
	const db = drizzle(createMemoryD1())
	const ids = []
	for (const file of files) ids.push(await loadThemeFile(db, file))
	const read = await piecesOf(db, ids)
	assert.deepEqual(read.map(themeFileOf), files.map(inStoredOrder))
})

// A child of Root reading Root's part, and joining a property it makes and one Root makes.
const child = (madeProperties) =>
	themeFile.parse({
		engines: { sitefreq: '>=1.0.0' },
		id: '00000000-0000-4000-8000-0000000000b1',
		name: 'Child',
		class: 'theme-child',
		version: '1.0.0',
		parent: { id: root.id, versions: `^${root.version}` },
		parentParts: { 'fill-alpha': { value: 0.5 } },
		...(madeProperties ? { madeProperties } : {}),
		rules: [
			{
				classes: ['sf-chip'],
				properties: { 'outline-color': { value: { parentPart: 'fill-color' } } },
				parentParts: { 'fill-color': { value: null } },
				makes: ['background-color'],
			},
		],
	})

test("a parent's part read is stored by its name, as a numbered read of its own", async () => {
	const { d1, db } = await seeded()
	const file = child()
	const releaseId = await loadThemeFile(db, file)
	const { results } = await d1
		.prepare(
			`SELECT value, part_name FROM theme_settings
			 JOIN setting_parent_part_reads ON setting_id = theme_settings.id
			 WHERE release_id = ?`,
		)
		.bind(releaseId)
		.all()
	assert.deepEqual(
		results.map((row) => ({ ...row })),
		[{ value: '{"parentPart":1}', part_name: 'fill-color' }],
	)
	const cleared = await d1
		.prepare(
			"SELECT value FROM theme_settings WHERE release_id = ? AND parent_part = 'fill-color'",
		)
		.bind(releaseId)
		.first('value')
	assert.equal(cleared, 'null')
	const [read] = await piecesOf(db, [releaseId])
	assert.deepEqual(themeFileOf(read), inStoredOrder(file))
})

test('a shape joins a made property in its own join table when its theme makes it, else in its parent’s', async () => {
	const count = (d1, table, releaseId) =>
		d1
			.prepare(
				`SELECT count(*) AS n FROM ${table} JOIN theme_rules ON theme_rules.id = rule_id WHERE release_id = ?`,
			)
			.bind(releaseId)
			.first('n')
	const joins = async (file) => {
		const { d1, db } = await seeded()
		const releaseId = await loadThemeFile(db, file)
		return {
			own: await count(d1, 'made_property_shapes', releaseId),
			parents: await count(d1, 'parent_made_property_shapes', releaseId),
		}
	}
	// Root makes background-color; the child joins it by name.
	assert.deepEqual(await joins(child()), { own: 0, parents: 1 })
	const madeBy = { value: { parentPart: 'fill-color' } }
	assert.deepEqual(await joins(child({ 'background-color': madeBy })), { own: 1, parents: 0 })
})

test('two releases of one theme are installed side by side, and one is on', async () => {
	const { db, rootRelease, darkRelease } = await seeded()
	const newerVersion = semver.inc(dark.version, 'minor')
	const newer = themeFile.parse({ ...dark, version: newerVersion, note: 'A newer Dark.' })
	const newerRelease = await loadThemeFile(db, newer)
	const [older, later] = await piecesOf(db, [darkRelease, newerRelease])
	assert.deepEqual(
		[older.record, later.record].map(({ id, version, note }) => ({ id, version, note })),
		[
			{ id: dark.id, version: dark.version, note: dark.note },
			{ id: dark.id, version: newerVersion, note: 'A newer Dark.' },
		],
	)
	assert.deepEqual(
		(await listEnabledThemes(db)).map(({ releaseId }) => releaseId),
		[rootRelease, darkRelease],
	)
})

test('releases come back in the order asked', async () => {
	const { db, rootRelease, darkRelease } = await seeded()
	const read = await piecesOf(db, [darkRelease, rootRelease])
	assert.deepEqual(
		read.map(({ record }) => record.name),
		[dark.name, root.name],
	)
	assert.deepEqual(await piecesOf(db, []), [])
})

test('a release not installed fails', async () => {
	const { db } = await seeded()
	await assert.rejects(piecesOf(db, ['00000000-0000-4000-8000-000000000000']), /isn't installed/)
})

test("a value the tables hold wrongly is that piece's fault, and the rest reads", async () => {
	const { d1, db, rootRelease } = await seeded()
	// A token's value made one the file's schema refuses.
	const { results } = await d1
		.prepare(
			`SELECT id, token_name FROM theme_settings WHERE release_id = ? AND token_name IS NOT NULL
			 AND id NOT IN (SELECT setting_id FROM setting_token_reads) LIMIT 1`,
		)
		.bind(rootRelease)
		.all()
	await d1
		.prepare(`UPDATE theme_settings SET value = '{"nonsense":1}' WHERE id = ?`)
		.bind(results[0].id)
		.run()
	const [read] = await piecesOf(db, [rootRelease])
	const damaged = read.tokens.find(({ name }) => name === results[0].token_name)
	assert.match(damaged.value.fault, /isn't a theme file's value/)
	assert.equal(read.tokens.filter(({ value }) => 'fault' in value).length, 1)
	assert.throws(
		() => themeFileOf(read),
		({ message }) =>
			message.startsWith(`Root ${root.version} has no file: the token `)
			&& message.includes("isn't a theme file's value"),
	)
})

test('rows that make no piece of a theme file are listed', async () => {
	const { d1, db, rootRelease } = await seeded()
	// A spec part set for the whole theme: the file sets spec parts only in rules.
	const { results } = await d1.prepare('SELECT name FROM spec_parts LIMIT 1').all()
	const id = '11111111-1111-4111-8111-111111111111'
	await d1
		.prepare(
			`INSERT INTO theme_settings (id, release_id, rule_id, spec_part, value)
			 VALUES (?, ?, NULL, ?, '0')`,
		)
		.bind(id, rootRelease, results[0].name)
		.run()
	const [read] = await piecesOf(db, [rootRelease])
	assert.deepEqual(read.unmade, [
		{ piece: `the setting ${id}`, fault: 'A spec part is set only by a rule' },
	])
})
