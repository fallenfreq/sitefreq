// From api/: pnpm test, which builds dist/ first. A value stored with its reads as numbers reads
// back as the same value, for every value Root and Dark set; and the numbering gives a value one
// stored form.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readStoredValue, toStoredValue } from '../dist/domain/storedValue.js'
import { themeClearableValue, themeValue } from '../dist/domain/themeFile.js'
import { dark, root, settingValues } from './themeFiles.mjs'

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
			assert.deepEqual(
				readStoredValue(schema, stored.value, readsOf(stored, ids)),
				{ value },
				at,
			)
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
	assert.deepEqual(readStoredValue(themeClearableValue, stored.value, readsOf(stored, ids)), {
		value: null,
	})
})

test('a part the theme has not is refused', () => {
	assert.throws(() => toStoredValue({ part: 'missing' }, findPart), /part missing/)
	assert.throws(() => toStoredValue({ parentPart: 'fill' }, findPart), /parent's part fill/)
})

test('a number with no read row is a fault, said and not thrown', () => {
	const none = { parts: new Map(), tokens: new Map(), specParts: new Map() }
	assert.match(
		readStoredValue(themeValue, '{"part":1}', none).fault,
		/part 1, which has no read row/,
	)
})

test('a stored value that is not a theme file value is a fault, with the schema saying why', () => {
	const none = { parts: new Map(), tokens: new Map(), specParts: new Map() }
	assert.match(
		readStoredValue(themeValue, '{"nonsense":1}', none).fault,
		/isn't a theme file's value/,
	)
})

test("a name this release hasn't is read back by its shape, as text", () => {
	const none = { parts: new Map(), tokens: new Map(), specParts: new Map() }
	assert.deepEqual(readStoredValue(themeValue, '{"value":1,"unit":"furlong"}', none), {
		value: { value: 1, unit: 'furlong' },
	})
})
