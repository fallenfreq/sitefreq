// From the package: node --test 'test/*.test.mjs'
import cssProperties from 'mdn-data/css/properties.json' with { type: 'json' }
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { outByRule, PROPERTY_FAMILIES, THEME_PROPERTIES } from '../themeProperties.ts'

const families = Object.entries(PROPERTY_FAMILIES)

test("every property in the browsers' data is out by rule or in exactly one family", () => {
	const unsorted = []
	const twice = []
	for (const name of Object.keys(cssProperties)) {
		if (outByRule(name)) continue
		const holding = families.filter(([, family]) => family.properties.includes(name))
		if (holding.length === 0) unsorted.push(name)
		if (holding.length > 1) twice.push(`${name}: ${holding.map(([key]) => key).join(', ')}`)
	}
	assert.deepEqual({ unsorted, twice }, { unsorted: [], twice: [] })
})

test('no family lists a property that is out by rule, or one twice', () => {
	const listed = families.flatMap(([, family]) => family.properties)
	assert.deepEqual(listed.filter(outByRule), [])
	assert.deepEqual(
		listed.filter((name, at) => listed.indexOf(name) !== at),
		[],
	)
})

test('a theme may set looks, never layout behaviour, and places only its own decorations', () => {
	const place = (name) => THEME_PROPERTIES.find((property) => property.name === name)?.place
	assert.equal(place('background-color'), 'anyRule')
	assert.equal(place('text-align'), 'anyRule')
	assert.equal(place('display'), 'ownContent')
	assert.equal(place('margin-top'), 'decorations')
	assert.equal(place('float'), undefined)
	assert.equal(place('padding'), undefined, 'a shorthand is out: a theme sets longhands')
	assert.equal(place('-webkit-mask-image'), undefined, 'one written form: no browser prefix')
})

test("a property's passing down is the data's", () => {
	const passesDown = (name) =>
		THEME_PROPERTIES.find((property) => property.name === name)?.passesDown
	assert.equal(passesDown('color'), true)
	assert.equal(passesDown('background-color'), false)
})
