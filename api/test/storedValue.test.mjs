// From api/: pnpm test, which builds dist/ first. A value stored with its reads as numbers reads
// back as the same value, for every value Root and Dark set; and the numbering gives a value one
// stored form.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fromStoredValue, toStoredValue } from '../dist/domain/storedValue.js'
import { themeFile, themeTokenValue, themeValue } from '../dist/domain/themeFile.js'

const THEMES = new URL('../themes/', import.meta.url)
const read = (name) => themeFile.parse(JSON.parse(readFileSync(new URL(name, THEMES), 'utf8')))
const root = read('root.json')
const dark = read('dark.json')

// Each value a theme file sets, with the schema it reads back through.
function* settingValues(file) {
	const partValue = themeValue.nullable()
	for (const [name, { value }] of Object.entries(file.tokens ?? {}))
		yield { at: `token ${name}`, value, schema: themeTokenValue }
	for (const [name, part] of Object.entries(file.parts ?? {}))
		for (const kind of ['default', 'formula'])
			if (part[kind] !== undefined)
				yield { at: `part ${name}'s ${kind}`, value: part[kind], schema: themeValue }
	for (const [name, { value }] of Object.entries(file.parentParts ?? {}))
		yield { at: `parent part ${name}`, value, schema: themeValue }
	for (const [name, { value }] of Object.entries(file.madeProperties ?? {}))
		yield { at: `made ${name}`, value, schema: themeValue }
	for (const [index, rule] of (file.rules ?? []).entries())
		for (const [kind, schema] of [
			['parts', partValue],
			['parentParts', partValue],
			['specParts', partValue],
			['properties', themeValue],
		])
			for (const [name, { value }] of Object.entries(rule[kind] ?? {}))
				yield { at: `rule ${index}'s ${kind} ${name}`, value, schema }
}

// Part ids made from whose part it is and its name, as the database's would be.
const partsOf = (file, parent) => {
	const ids = new Map()
	for (const name of Object.keys(file.parts ?? {})) ids.set(`own ${name}`, { name, whose: 'own' })
	for (const name of Object.keys(parent?.parts ?? {}))
		ids.set(`parent ${name}`, { name, whose: 'parent' })
	return ids
}
const findPartIn = (ids) => (whose, name) =>
	ids.has(`${whose} ${name}`) ? `${whose} ${name}` : undefined
const readsOf = (stored, ids) => ({
	parts: new Map(stored.partReads.map(({ number, partId }) => [number, ids.get(partId)])),
	tokens: new Map(stored.tokenReads.map(({ number, tokenName }) => [number, tokenName])),
	specParts: new Map(stored.specPartReads.map(({ number, specPart }) => [number, specPart])),
})

for (const [name, file, parent] of [
	['Root', root, undefined],
	['Dark', dark, root],
])
	test(`every value ${name} sets reads back as it was`, () => {
		const ids = partsOf(file, parent)
		let reads = 0
		for (const { at, value, schema } of settingValues(file)) {
			const stored = toStoredValue(value, findPartIn(ids))
			reads +=
				stored.partReads.length + stored.tokenReads.length + stored.specPartReads.length
			assert.deepEqual(fromStoredValue(schema, stored.value, readsOf(stored, ids)), value, at)
		}
		assert.ok(reads > 0, `${name} reads something`)
	})

const ids = partsOf({ parts: { fill: {}, alpha: {} } }, { parts: { tint: {} } })
const findPart = findPartIn(ids)

test('numbers count within each kind, in the order each is first read, once each', () => {
	const stored = toStoredValue(
		[
			{
				function: 'rgb',
				args: ['from', { part: 'fill' }, 'r', 'g', 'b', '/', { part: 'alpha' }],
			},
			',',
			{ token: '--sf-primary', role: 'color' },
			{ parentPart: 'tint' },
			{ part: 'fill' },
			{ specPart: '--sf-divider' },
		],
		findPart,
	)
	assert.deepEqual(JSON.parse(stored.value), [
		{ function: 'rgb', args: ['from', { part: 1 }, 'r', 'g', 'b', '/', { part: 2 }] },
		',',
		{ token: 1, role: 'color' },
		{ part: 3 },
		{ part: 1 },
		{ specPart: 1 },
	])
	assert.deepEqual(stored.partReads, [
		{ number: 1, partId: 'own fill' },
		{ number: 2, partId: 'own alpha' },
		{ number: 3, partId: 'parent tint' },
	])
	assert.deepEqual(stored.tokenReads, [{ number: 1, tokenName: '--sf-primary' }])
	assert.deepEqual(stored.specPartReads, [{ number: 1, specPart: '--sf-divider' }])
})

test('an unset value is stored as null, reading nothing', () => {
	const stored = toStoredValue(null, findPart)
	assert.deepEqual(stored, { value: 'null', partReads: [], tokenReads: [], specPartReads: [] })
	assert.equal(fromStoredValue(themeValue.nullable(), stored.value, readsOf(stored, ids)), null)
})

test('a part the theme has not is refused', () => {
	assert.throws(() => toStoredValue({ part: 'missing' }, findPart), /part missing/)
	assert.throws(() => toStoredValue({ parentPart: 'fill' }, findPart), /parent's part fill/)
})

test('a number with no read row fails with a message', () => {
	const none = { parts: new Map(), tokens: new Map(), specParts: new Map() }
	assert.throws(
		() => fromStoredValue(themeValue, '{"part":1}', none),
		/part 1, which has no read row/,
	)
})

test('a stored value that is not a theme file value fails with the schema saying why', () => {
	const none = { parts: new Map(), tokens: new Map(), specParts: new Map() }
	assert.throws(
		() => fromStoredValue(themeValue, '{"nonsense":1}', none),
		/isn't a theme file's value/,
	)
})
