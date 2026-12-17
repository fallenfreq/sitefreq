// From api/: pnpm test, which builds dist/ first. A shape's key is the same however its classes
// are listed, and differs between shapes: every rule in Root and Dark has its own.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { shapeKey, shapeOfRule } from '../dist/domain/shapeKey.js'
import { themeFile } from '../dist/domain/themeFile.js'

const THEMES = new URL('../themes/', import.meta.url)
const read = (name) => themeFile.parse(JSON.parse(readFileSync(new URL(name, THEMES), 'utf8')))

const keyOf = (rule) => shapeKey(shapeOfRule(rule))

test('the order classes are listed in makes no difference', () => {
	assert.equal(
		keyOf({
			classes: ['sf-variant-primary', 'sf-on-hover'],
			inside: ['sf-field', 'sf-is-overlay'],
		}),
		keyOf({
			classes: ['sf-on-hover', 'sf-variant-primary'],
			inside: ['sf-is-overlay', 'sf-field'],
		}),
	)
})

test('what a shape has not is left out of its key', () => {
	assert.equal(keyOf({ classes: ['sf-field'] }), '{"styled":["sf-field"]}')
	assert.equal(
		keyOf({
			classes: ['sf-field'],
			element: 'a',
			decoration: 'before',
			keyboardFocus: true,
			hasChild: ['sf-icon'],
		}),
		'{"element":"a","decoration":"before","keyboardFocus":true,"relation":"hasChild","styled":["sf-field"],"related":["sf-icon"]}',
	)
})

test('the same classes under another relation, or worn by the other element, are another shape', () => {
	const keys = [
		keyOf({ classes: ['sf-field'], inside: ['sf-icon'] }),
		keyOf({ classes: ['sf-field'], has: ['sf-icon'] }),
		keyOf({ classes: ['sf-icon'], inside: ['sf-field'] }),
		keyOf({ classes: ['sf-field', 'sf-icon'] }),
	]
	assert.equal(new Set(keys).size, keys.length)
})

for (const name of ['root.json', 'dark.json'])
	test(`every rule in ${name} has its own shape`, () => {
		const keys = (read(name).rules ?? []).map(keyOf)
		assert.equal(new Set(keys).size, keys.length)
	})
