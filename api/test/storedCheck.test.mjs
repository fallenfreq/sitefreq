// From api/: pnpm test, which builds dist/ first. The check of what the theme tables store finds
// nothing wrong with the seeded Root and Dark, and reports each fault made by hand in SQL, naming
// its setting, rule or release. A value's faults show as a value that can't be read back, or one that
// comes out otherwise when written again.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seed } from '../dist/domain/seed.js'
import { storedThemeFaults } from '../dist/domain/storedCheck.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'

async function seeded() {
	const d1 = createMemoryD1()
	await seed(drizzle(d1))
	return {
		rows: async (sql, ...values) =>
			(
				await d1
					.prepare(sql)
					.bind(...values)
					.all()
			).results,
		run: (sql, ...values) =>
			d1
				.prepare(sql)
				.bind(...values)
				.run(),
		faults: () => storedThemeFaults(drizzle(d1)),
	}
}

test('the seeded Root and Dark store what the check expects', async () => {
	const db = await seeded()
	const [{ releases }] = await db.rows(
		"SELECT count(*) AS releases FROM theme_releases WHERE name IN ('Root', 'Dark')",
	)
	assert.equal(releases, 2)
	for (const table of [
		'theme_settings',
		'setting_part_reads',
		'setting_token_reads',
		'setting_spec_part_reads',
		'theme_rules',
		'theme_rule_classes',
	]) {
		const [{ n }] = await db.rows(`SELECT count(*) AS n FROM ${table}`)
		assert.ok(n > 0, `${table} has rows to check`)
	}
	assert.deepEqual(await db.faults(), [])
})

test('a number in a value with no read row', async () => {
	const db = await seeded()
	const [{ settingId, number }] = await db.rows(
		'SELECT setting_id AS settingId, number FROM setting_part_reads LIMIT 1',
	)
	await db.run(
		'DELETE FROM setting_part_reads WHERE setting_id = ? AND number = ?',
		settingId,
		number,
	)
	assert.deepEqual(await db.faults(), [
		`Setting ${settingId}: its value can't be read back (The stored value reads part ${number}, which has no read row).`,
	])
})

test('a read row its value never reads', async () => {
	const db = await seeded()
	const [{ settingId }] = await db.rows(
		`SELECT id AS settingId FROM theme_settings
		 WHERE id NOT IN (SELECT setting_id FROM setting_token_reads) LIMIT 1`,
	)
	const [{ name }] = await db.rows('SELECT name FROM design_tokens LIMIT 1')
	await db.run(
		'INSERT INTO setting_token_reads (setting_id, number, token_name) VALUES (?, 1, ?)',
		settingId,
		name,
	)
	assertWrittenOtherwise(await db.faults(), settingId)
})

// One fault: the setting's value written again isn't as stored.
function assertWrittenOtherwise(faults, settingId) {
	assert.equal(faults.length, 1, faults.join('\n'))
	assert.match(
		faults[0],
		new RegExp(`^Setting ${settingId}: stored as .*, but written again it is `),
	)
}

// One setting given a value of part reads and read rows of its own, each row a different part.
async function partReadsOnly(db, value, rowNumbers) {
	// A setting of a release with parts of its own (Root's: Dark has none).
	const [{ settingId }] = await db.rows(
		'SELECT id AS settingId FROM theme_settings WHERE release_id IN (SELECT release_id FROM parts) LIMIT 1',
	)
	for (const table of [
		'setting_part_reads',
		'setting_parent_part_reads',
		'setting_token_reads',
		'setting_spec_part_reads',
	])
		await db.run(`DELETE FROM ${table} WHERE setting_id = ?`, settingId)
	await db.run(
		'UPDATE theme_settings SET value = ? WHERE id = ?',
		JSON.stringify(value),
		settingId,
	)
	const partIds = await db.rows(
		'SELECT id FROM parts WHERE release_id = (SELECT release_id FROM theme_settings WHERE id = ?) LIMIT ?',
		settingId,
		rowNumbers.length,
	)
	for (const [index, number] of rowNumbers.entries())
		await db.run(
			'INSERT INTO setting_part_reads (setting_id, number, part_id) VALUES (?, ?, ?)',
			settingId,
			number,
			partIds[index].id,
		)
	return settingId
}

test('numbers run from 1 in the order each first appears, a repeat keeping its number', async () => {
	const db = await seeded()
	await partReadsOnly(db, [{ part: 1 }, { part: 2 }, { part: 1 }], [1, 2])
	assert.deepEqual(await db.faults(), [])
})

for (const [what, value, rowNumbers] of [
	['numbers that start at 2', { part: 2 }, [2]],
	['numbers that skip one', [{ part: 1 }, { part: 3 }], [1, 3]],
	['numbers out of the order they appear in', [{ part: 2 }, { part: 1 }], [1, 2]],
])
	test(what, async () => {
		const db = await seeded()
		const settingId = await partReadsOnly(db, value, rowNumbers)
		assertWrittenOtherwise(await db.faults(), settingId)
	})

test('a value with a name where its number should be', async () => {
	const db = await seeded()
	const settingId = await partReadsOnly(db, { part: 'fill' }, [])
	assert.deepEqual(await db.faults(), [
		`Setting ${settingId}: its value can't be read back (A stored part read holds a number: got fill).`,
	])
})

test("a value the theme file's schema refuses", async () => {
	const db = await seeded()
	const settingId = await partReadsOnly(db, { nonsense: 1 }, [])
	const faults = await db.faults()
	assert.equal(faults.length, 1, faults.join('\n'))
	assert.match(
		faults[0],
		new RegExp(
			`^Setting ${settingId}: its value can't be read back \\(It isn't a theme file's value`,
		),
	)
})

test("a shape key that isn't its columns' and classes'", async () => {
	const db = await seeded()
	const [{ ruleId, shapeKey }] = await db.rows(
		'SELECT id AS ruleId, shape_key AS shapeKey FROM theme_rules LIMIT 1',
	)
	const altered = '{"styled":["sf-altered"]}'
	await db.run('UPDATE theme_rules SET shape_key = ? WHERE id = ?', altered, ruleId)
	assert.deepEqual(await db.faults(), [
		`Rule ${ruleId}: its shape key is ${altered}, but its columns and classes make ${shapeKey}.`,
	])
})

test('a class row taken from a shape', async () => {
	const db = await seeded()
	const [{ ruleId, wornBy, className }] = await db.rows(
		`SELECT rule_id AS ruleId, worn_by AS wornBy, class_name AS className
		 FROM theme_rule_classes LIMIT 1`,
	)
	await db.run(
		'DELETE FROM theme_rule_classes WHERE rule_id = ? AND worn_by = ? AND class_name = ?',
		ruleId,
		wornBy,
		className,
	)
	const faults = await db.faults()
	assert.equal(faults.length, 1)
	assert.match(faults[0], new RegExp(`^Rule ${ruleId}: its shape key is .*${className}.*, but`))
})

// ─── What no key can hold ────────────────────────────────────────────────

test("a parent's versions named without a parent, and a parent without its versions", async () => {
	const db = await seeded()
	const idOf = async (name) =>
		(await db.rows('SELECT id FROM theme_releases WHERE name = ?', name))[0].id
	const [root, dark] = [await idOf('Root'), await idOf('Dark')]
	await db.run("UPDATE theme_releases SET parent_versions = '^1.0.0' WHERE id = ?", root)
	await db.run('UPDATE theme_releases SET parent_versions = NULL WHERE id = ?', dark)
	assert.deepEqual(
		(await db.faults()).toSorted(),
		[
			`Release ${root}: it names a parent's versions, but its theme has no parent.`,
			`Release ${dark}: its theme has a parent, but it names no versions of it.`,
		].toSorted(),
	)
})

// A setting of Dark's and a part of Root's, as read rows have no release column.
async function darkSettingAndRootPart(db) {
	const [{ settingId }] = await db.rows(
		`SELECT theme_settings.id AS settingId FROM theme_settings
		 JOIN theme_releases ON theme_releases.id = release_id
		 WHERE name = 'Dark' LIMIT 1`,
	)
	const [{ partId }] = await db.rows(
		`SELECT parts.id AS partId FROM parts JOIN theme_releases ON theme_releases.id = release_id
		 WHERE theme_releases.name = 'Root' LIMIT 1`,
	)
	return { settingId, partId }
}

test("a part read of another release's part", async () => {
	const db = await seeded()
	const { settingId, partId } = await darkSettingAndRootPart(db)
	await db.run(`UPDATE theme_settings SET value = '{"part":1}' WHERE id = ?`, settingId)
	for (const table of [
		'setting_part_reads',
		'setting_parent_part_reads',
		'setting_token_reads',
		'setting_spec_part_reads',
	])
		await db.run(`DELETE FROM ${table} WHERE setting_id = ?`, settingId)
	await db.run(
		'INSERT INTO setting_part_reads (setting_id, number, part_id) VALUES (?, 1, ?)',
		settingId,
		partId,
	)
	assert.deepEqual(await db.faults(), [
		`Setting ${settingId}: its read 1 is of the part ${partId}, another release's.`,
	])
})

test("an own made property's shape joining another release's setting", async () => {
	const db = await seeded()
	// Root's made background-color, joined by a rule of Dark's.
	const [{ settingId }] = await db.rows(
		"SELECT id AS settingId FROM theme_settings WHERE rule_id IS NULL AND property = 'background-color'",
	)
	const [{ ruleId }] = await db.rows(
		`SELECT theme_rules.id AS ruleId FROM theme_rules JOIN theme_releases ON theme_releases.id = release_id
		 WHERE name = 'Dark' LIMIT 1`,
	)
	await db.run(
		"INSERT INTO made_property_shapes (setting_id, property, rule_id) VALUES (?, 'background-color', ?)",
		settingId,
		ruleId,
	)
	assert.deepEqual(await db.faults(), [
		`Rule ${ruleId}: it joins background-color made by the setting ${settingId}, another release's.`,
	])
})

test('a property joined in both join tables', async () => {
	const db = await seeded()
	const [{ ruleId, property }] = await db.rows(
		'SELECT rule_id AS ruleId, property FROM made_property_shapes LIMIT 1',
	)
	await db.run(
		'INSERT INTO parent_made_property_shapes (rule_id, property) VALUES (?, ?)',
		ruleId,
		property,
	)
	assert.deepEqual(await db.faults(), [
		`Rule ${ruleId}: it joins ${property} both as its own and as its parent's.`,
	])
})
