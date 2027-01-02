// From the package: node --test 'test/*.test.mjs'
import { definitionSyntax, lexer } from '@eslint/css-tree'
import webref from '@webref/css/css.json' with { type: 'json' }
import cssProperties from 'mdn-data/css/properties.json' with { type: 'json' }
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
	PROPERTY_FAMILIES,
	SPEC_PART_TYPES,
	SPEC_PARTS,
	THEME_PROPERTIES,
} from '../themeProperties.ts'
import { COMPOSITE_PART_TYPES, COMPOSITE_PARTS, TOKEN_KIND_TYPES } from '../tokens.ts'

const families = Object.entries(PROPERTY_FAMILIES)

// Out by rule, read from the data: a browser-prefixed or non-standard property, as a theme is
// written in standard CSS; and a shorthand browsers have the longhands of, as it resets longhands
// other rules on the element set.
const outByRule = (name) =>
	name.startsWith('-')
	|| ['nonstandard', 'obsolete'].includes(cssProperties[name].status)
	|| isShorthand(name)

// No one source marks every shorthand: MDN's data gives some an initial value for each longhand,
// W3C's lists the longhands of most, and `text-box` shows only in its grammar, which names them.
// MDN's data stands for what browsers have: W3C's also splits `box-shadow`, which no browser does.
const w3cLonghands = new Map(
	webref.properties.map(({ name, longhands }) => [name, longhands ?? []]),
)
function isShorthand(name) {
	const { initial, syntax } = cssProperties[name]
	const longhands = w3cLonghands.get(name) ?? []
	const named = new Set([...syntax.matchAll(/<'([a-z-]+)'/g)].map(([, property]) => property))
	return (
		Array.isArray(initial)
		|| (longhands.length > 0
			&& longhands.every((longhand) => cssProperties[longhand]?.status === 'standard'))
		|| named.size > 1
	)
}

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
	assert.equal(place('box-shadow'), 'anyRule', 'no browser has its longhands')
	assert.equal(place('-webkit-mask-image'), undefined, 'one written form: no browser prefix')
})

test("a property's passing down is the data's", () => {
	const passesDown = (name) =>
		THEME_PROPERTIES.find((property) => property.name === name)?.passesDown
	assert.equal(passesDown('color'), true)
	assert.equal(passesDown('background-color'), false)
})

// ─── What each spec part and token holds ─────────────────────────────────

const namedIn = (type) => {
	const names = []
	definitionSyntax.walk(definitionSyntax.parse(type), (node) => {
		if (node.type === 'Type') names.push(lexer.types[node.name] ? null : `<${node.name}>`)
		else if (node.type === 'Property')
			names.push(lexer.properties[node.name] ? null : node.name)
	})
	return names.filter((name) => name !== null)
}

test('every spec part has exactly one type, and every type is a spec part', () => {
	const typed = SPEC_PART_TYPES.map(([part]) => part)
	assert.deepEqual(typed.toSorted(), [...SPEC_PARTS].toSorted())
	assert.equal(new Set(typed).size, typed.length)
})

test("a spec part's type is worked out from what its classes set, or the spec's words", () => {
	assert.deepEqual(Object.fromEntries(SPEC_PART_TYPES), {
		'--sf-gap': '<length>',
		'--sf-padding': '<length>',
		'--sf-shadow-color': '<color>',
		'--sf-bg-alpha': '<number>',
		'--sf-color-alpha': '<number>',
		'--sf-border-alpha': '<number>',
		'--sf-shadow-alpha': '<number>',
		'--sfx-line-width': '<length>',
		'--sfx-line-gap': '<length>',
		'--sfx-ring-alpha': '<number [0,1]>',
		'--sfx-gap-beside': '<length>',
		'--sf-divider': "<'border'>",
	})
})

test("every spec part's, token kind's and composite part's type is CSS's notation, naming what CSS has", () => {
	const types = [
		...SPEC_PART_TYPES.map(([, type]) => type),
		...Object.values(TOKEN_KIND_TYPES),
		...Object.values(COMPOSITE_PART_TYPES).flatMap((parts) =>
			Object.values(parts).filter((type) => type !== null),
		),
	]
	for (const type of types) assert.deepEqual(namedIn(type), [], type)
})

test("a composite token's parts are typed one for one, its flag holding no value", () => {
	for (const [kind, parts] of Object.entries(COMPOSITE_PARTS))
		assert.deepEqual(Object.keys(COMPOSITE_PART_TYPES[kind]).toSorted(), [...parts].toSorted())
	assert.equal(COMPOSITE_PART_TYPES.shadow.inset, null)
})

// A text token is read as a font list: CSS's own `<'font-family'>` is one item of it.
test("a text token's type is font-family's grammar", () => {
	const fontList = '"Source Sans Pro", "Inter", system-ui, sans-serif'
	assert.ok(lexer.match(TOKEN_KIND_TYPES.text, fontList).matched)
	assert.ok(lexer.matchProperty('font-family', fontList).matched)
	assert.equal(lexer.match("<'font-family'>", fontList).matched, null)
})
