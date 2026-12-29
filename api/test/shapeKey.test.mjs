// From api/: pnpm test, which builds dist/ first. A shape's key is the same however its classes
// are listed, and differs between shapes. That no theme holds a shape twice is the database's
// unique key, met whenever the seed loads Root and Dark.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shapeKey, shapeOfRule } from '../dist/domain/shapeKey.js'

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

test('a rule in any state is another shape, and one not in any state keeps the key it had', () => {
	assert.equal(
		keyOf({ classes: ['sf-on-hover'], inAnyState: true }),
		'{"inAnyState":true,"styled":["sf-on-hover"]}',
	)
	assert.equal(keyOf({ classes: ['sf-on-hover'] }), '{"styled":["sf-on-hover"]}')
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
