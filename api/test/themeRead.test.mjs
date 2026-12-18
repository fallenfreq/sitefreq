// From api/: pnpm test, which builds dist/ first. Root and Dark, loaded by the seed and read back
// whole, are their files again (the order of rules and of a rule's classes aside, which isn't
// stored); and what the tables hold wrongly fails with a message.
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seedDesignLists } from '../dist/domain/designLists.js'
import { seed } from '../dist/domain/seed.js'
import { themeFile } from '../dist/domain/themeFile.js'
import { loadThemeFile } from '../dist/domain/themeLoad.js'
import { readThemeFiles } from '../dist/domain/themeRead.js'
import { addVocabularyEntry } from '../dist/domain/vocabulary.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'
import { dark, root } from './themeFiles.mjs'

async function seeded() {
	const d1 = createMemoryD1()
	await seed(drizzle(d1))
	return d1
}

// The file with what isn't stored put in one order: rules by their classes and the rest of their
// shape, classes sorted. `$schema` is never stored.
function inStoredOrder({ $schema: _, rules, ...file }) {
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
	return {
		...file,
		...(rules
			? {
					rules: rules
						.map(sortedRule)
						.toSorted((a, b) => (byShape(a) < byShape(b) ? -1 : 1)),
				}
			: {}),
	}
}

test('Root and Dark read back as their files', async () => {
	const db = drizzle(await seeded())
	const [rootRead, darkRead] = await readThemeFiles(db, [root.id, dark.id])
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

	const db = drizzle(createMemoryD1())
	for (const entry of VOCABULARY) await addVocabularyEntry(db, entry)
	await seedDesignLists(db)
	for (const file of files) await loadThemeFile(db, file)
	const read = await readThemeFiles(
		db,
		files.map(({ id }) => id),
	)
	assert.deepEqual(read.map(inStoredOrder), files.map(inStoredOrder))
})

test('themes come back in the order asked', async () => {
	const db = drizzle(await seeded())
	const read = await readThemeFiles(db, [dark.id, root.id])
	assert.deepEqual(
		read.map(({ name }) => name),
		[dark.name, root.name],
	)
	assert.deepEqual(await readThemeFiles(db, []), [])
})

test('a theme not installed fails', async () => {
	const db = drizzle(await seeded())
	await assert.rejects(
		readThemeFiles(db, ['00000000-0000-4000-8000-000000000000']),
		/isn't installed/,
	)
})

test('what the tables hold wrongly fails, naming the theme', async () => {
	const d1 = await seeded()
	// A token's value made one the file's schema refuses.
	const { results } = await d1
		.prepare(
			`SELECT id FROM theme_settings WHERE theme_id = ? AND token_name IS NOT NULL
			 AND id NOT IN (SELECT setting_id FROM setting_token_reads) LIMIT 1`,
		)
		.bind(root.id)
		.all()
	await d1
		.prepare(`UPDATE theme_settings SET value = '{"nonsense":1}' WHERE id = ?`)
		.bind(results[0].id)
		.run()
	await assert.rejects(
		readThemeFiles(drizzle(d1), [root.id]),
		new RegExp(
			`^Error: ${root.name}'s setting ${results[0].id}: A stored value isn't a theme file's value`,
		),
	)
})

test('a setting the file has no place for fails, naming the theme', async () => {
	const d1 = await seeded()
	// A spec part set for the whole theme: the file sets spec parts only in rules.
	const { results } = await d1.prepare('SELECT name FROM spec_parts LIMIT 1').all()
	await d1
		.prepare(
			`INSERT INTO theme_settings (id, theme_id, rule_id, spec_part, value)
			 VALUES ('11111111-1111-4111-8111-111111111111', ?, NULL, ?, '0')`,
		)
		.bind(root.id, results[0].name)
		.run()
	await assert.rejects(
		readThemeFiles(drizzle(d1), [root.id]),
		new RegExp(`${root.name}, as the tables hold it, isn't a theme file`),
	)
})
