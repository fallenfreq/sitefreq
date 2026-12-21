// From api/: pnpm test, which builds dist/ first. Root and Dark, loaded by the seed and read back
// into their pieces, make their files again (the order of rules and of a rule's classes aside, which
// isn't stored, and notes, which the build doesn't read); and what the tables hold wrongly is that
// piece's fault, never the theme's.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seed } from '../dist/domain/seed.js'
import { themeFile } from '../dist/domain/themeFile.js'
import { loadThemeFile } from '../dist/domain/themeLoad.js'
import { themePieces } from '../dist/domain/themePieces.js'
import { readThemeRows } from '../dist/domain/themeRead.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'
import { dark, root } from './themeFiles.mjs'

async function seeded() {
	const d1 = createMemoryD1()
	await seed(drizzle(d1))
	return d1
}

const piecesOf = async (db, ids) => themePieces(await readThemeRows(db, ids), ids)

// A theme's file made again from its pieces: what loading it took apart, put back.
function fileOf({ record, tokens, parts, themeWide, madeProperties, rules, unmade }) {
	assert.deepEqual(unmade, [])
	const valueOf = (read) => {
		assert.ok('value' in read, read.fault)
		return { value: read.value }
	}
	const mapOf = (entries) => (entries.length === 0 ? undefined : Object.fromEntries(entries))
	const file = {
		engines: { sitefreq: record.sitefreqRange },
		id: record.id,
		name: record.name,
		class: record.class ?? undefined,
		version: record.version,
		parent: record.parent ?? undefined,
		tokens: mapOf(tokens.map(({ name, value }) => [name, valueOf(value)])),
		parts: mapOf(
			parts.map(({ name, label, type, passesDown, workedOut, defaultOrFormula }) => [
				name,
				{
					label,
					type,
					...(passesDown ? { passesDown } : {}),
					...(defaultOrFormula === undefined
						? {}
						: { [workedOut ? 'formula' : 'default']: valueOf(defaultOrFormula).value }),
				},
			]),
		),
		parentParts: mapOf(themeWide.map(({ part, value }) => [part, valueOf(value)])),
		madeProperties: mapOf(
			madeProperties.map(({ property, value }) => [property, valueOf(value)]),
		),
		rules: rules.length === 0 ? undefined : rules.map(ruleOf),
	}
	return JSON.parse(JSON.stringify(file))

	function ruleOf({ shape, settings, makes }) {
		const of = (kind, whose) =>
			mapOf(
				settings
					.filter(
						({ target }) =>
							target.kind === kind && (whose === undefined || target.whose === whose),
					)
					.map(({ target, value }) => [target.name, { value: valueOf(value).value }]),
			)
		return {
			classes: shape.styled,
			element: shape.element ?? undefined,
			decoration: shape.decoration ?? undefined,
			keyboardFocus: shape.keyboardFocus || undefined,
			...(shape.relation === null ? {} : { [shape.relation]: shape.related }),
			parts: of('part', 'own'),
			parentParts: of('part', 'parent'),
			specParts: of('specPart'),
			properties: of('property'),
			makes: makes.length === 0 ? undefined : makes,
		}
	}
}

// The file with what isn't stored or read put aside: rules by their classes and the rest of their
// shape, classes sorted; no notes; `$schema` is never stored.
function inStoredOrder({ $schema: _, rules, ...file }) {
	const withoutNotes = (at) =>
		JSON.parse(JSON.stringify(at, (key, value) => (key === 'note' ? undefined : value)))
	const sortedRule = (rule) => {
		const sorted = { ...rule, classes: rule.classes.toSorted() }
		for (const relation of ['inside', 'hasChild', 'has'])
			if (rule[relation]) sorted[relation] = rule[relation].toSorted()
		if (rule.makes) sorted.makes = rule.makes.toSorted()
		return sorted
	}
	const byShape = (rule) =>
		JSON.stringify([
			rule.classes,
			rule.element,
			rule.decoration,
			rule.keyboardFocus,
			rule.inside,
			rule.hasChild,
			rule.has,
		])
	return withoutNotes({
		...file,
		...(rules
			? {
					rules: rules
						.map(sortedRule)
						.toSorted((a, b) => (byShape(a) < byShape(b) ? -1 : 1)),
				}
			: {}),
	})
}

test("Root's and Dark's pieces make their files again", async () => {
	const db = drizzle(await seeded())
	const [rootRead, darkRead] = (await piecesOf(db, [root.id, dark.id])).map(fileOf)
	assert.deepEqual(inStoredOrder(rootRead), inStoredOrder(root))
	assert.deepEqual(inStoredOrder(darkRead), inStoredOrder(dark))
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
	for (const file of files) await loadThemeFile(db, file)
	const read = await piecesOf(
		db,
		files.map(({ id }) => id),
	)
	assert.deepEqual(read.map(fileOf).map(inStoredOrder), files.map(inStoredOrder))
})

test('themes come back in the order asked', async () => {
	const db = drizzle(await seeded())
	const read = await piecesOf(db, [dark.id, root.id])
	assert.deepEqual(
		read.map(({ record }) => record.name),
		[dark.name, root.name],
	)
	assert.deepEqual(await piecesOf(db, []), [])
})

test('a theme not installed fails', async () => {
	const db = drizzle(await seeded())
	await assert.rejects(piecesOf(db, ['00000000-0000-4000-8000-000000000000']), /isn't installed/)
})

test("a value the tables hold wrongly is that piece's fault, and the rest reads", async () => {
	const d1 = await seeded()
	// A token's value made one the file's schema refuses.
	const { results } = await d1
		.prepare(
			`SELECT id, token_name FROM theme_settings WHERE theme_id = ? AND token_name IS NOT NULL
			 AND id NOT IN (SELECT setting_id FROM setting_token_reads) LIMIT 1`,
		)
		.bind(root.id)
		.all()
	await d1
		.prepare(`UPDATE theme_settings SET value = '{"nonsense":1}' WHERE id = ?`)
		.bind(results[0].id)
		.run()
	const [read] = await piecesOf(drizzle(d1), [root.id])
	const damaged = read.tokens.find(({ name }) => name === results[0].token_name)
	assert.match(damaged.value.fault, /isn't a theme file's value/)
	assert.equal(read.tokens.filter(({ value }) => 'fault' in value).length, 1)
})

test('rows that make no piece of a theme file are listed', async () => {
	const d1 = await seeded()
	// A spec part set for the whole theme: the file sets spec parts only in rules.
	const { results } = await d1.prepare('SELECT name FROM spec_parts LIMIT 1').all()
	const id = '11111111-1111-4111-8111-111111111111'
	await d1
		.prepare(
			`INSERT INTO theme_settings (id, theme_id, rule_id, spec_part, value)
			 VALUES (?, ?, NULL, ?, '0')`,
		)
		.bind(id, root.id, results[0].name)
		.run()
	const [read] = await piecesOf(drizzle(d1), [root.id])
	assert.deepEqual(read.unmade, [
		{ piece: `the setting ${id}`, fault: 'A spec part is set only by a rule' },
	])
})
