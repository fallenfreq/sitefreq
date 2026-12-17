// From api/: pnpm test, which builds dist/ first. The check of what the theme tables store finds
// nothing wrong with the seeded Root and Dark, and reports each fault made by hand in SQL, naming
// its setting or rule.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seed } from '../dist/domain/seed.js'
import { storedThemeFaultsIn } from '../dist/domain/storedCheck.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'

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
		exec: (sql) => d1.exec(sql),
		faults: () => storedThemeFaultsIn(drizzle(d1)),
	}
}

test('the seeded Root and Dark store what the check expects', async () => {
	const db = await seeded()
	const [{ themes }] = await db.rows(
		"SELECT count(*) AS themes FROM themes WHERE name IN ('Root', 'Dark')",
	)
	assert.equal(themes, 2)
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
		`Setting ${settingId}: its value reads part ${number}, which has no read row.`,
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
	assert.deepEqual(await db.faults(), [
		`Setting ${settingId}: its token read row 1 isn't read by its value.`,
	])
})

// One setting given a value of part reads and read rows of its own, each row a different part.
async function partReadsOnly(db, value, rowNumbers) {
	const [{ settingId }] = await db.rows('SELECT id AS settingId FROM theme_settings LIMIT 1')
	for (const table of ['setting_part_reads', 'setting_token_reads', 'setting_spec_part_reads'])
		await db.run(`DELETE FROM ${table} WHERE setting_id = ?`, settingId)
	await db.run(
		'UPDATE theme_settings SET value = ? WHERE id = ?',
		JSON.stringify(value),
		settingId,
	)
	const partIds = await db.rows('SELECT id FROM parts LIMIT ?', rowNumbers.length)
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

for (const [what, value, rowNumbers, inValue, inOrder] of [
	['numbers that start at 2', { part: 2 }, [2], '2', '1'],
	['numbers that skip one', [{ part: 1 }, { part: 3 }], [1, 3], '1, 3', '1, 2'],
	['numbers out of the order they appear in', [{ part: 2 }, { part: 1 }], [1, 2], '2, 1', '1, 2'],
])
	test(what, async () => {
		const db = await seeded()
		const settingId = await partReadsOnly(db, value, rowNumbers)
		assert.deepEqual(await db.faults(), [
			`Setting ${settingId}: its part numbers, in the order each first appears, are ${inValue}, not ${inOrder}.`,
		])
	})

test('a value with a name where its number should be', async () => {
	const db = await seeded()
	const settingId = await partReadsOnly(db, { part: 'fill' }, [])
	assert.deepEqual(await db.faults(), [
		`Setting ${settingId}: its value can't be read (its part read holds fill, not a number).`,
	])
})

test('a read row for a setting that is not there', async () => {
	const db = await seeded()
	const [{ id }] = await db.rows('SELECT id FROM parts LIMIT 1')
	await db.exec('PRAGMA foreign_keys = OFF')
	await db.run(
		"INSERT INTO setting_part_reads (setting_id, number, part_id) VALUES ('gone', 1, ?)",
		id,
	)
	assert.deepEqual(await db.faults(), [
		"The part read row 1 is for setting gone, which isn't there.",
	])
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
