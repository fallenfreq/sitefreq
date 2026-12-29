// From api/: pnpm test, which builds dist/ first. Where a theme's rule is written: its selector, and
// the layer and order it's written in, as T-190's plan says. What its block declares is the build's
// (stylesheetPass.test.mjs).
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { placeOfRule } from '../dist/domain/css/themeShapesCss.js'
import { shapeOfRule } from '../dist/domain/shapeKey.js'

const classes = new Map(
	VOCABULARY.map(({ name, kind, cascadeOrder, pseudo }) => [
		name,
		{ kind, order: cascadeOrder ?? 0, pseudoClasses: pseudo ? [pseudo] : [] },
	]),
)

const shapeOf = (rule) => placeOfRule(shapeOfRule(rule), classes)
const one = { properties: { opacity: { value: 1 } } }

test('the selector: element, classes by kind then name, states, focus, relation, decoration', () => {
	const shape = shapeOf({
		element: 'button',
		classes: ['sf-on-hover', 'sf-chip'],
		keyboardFocus: true,
		inside: ['sf-on-selected', 'sf-depth-1'],
		decoration: 'before',
		...one,
	})
	assert.equal(
		shape.selector,
		'.sf-depth-1.sf-on-selected button.sf-chip.sf-on-hover:hover:focus-visible::before',
	)
	assert.equal(
		shapeOf({ classes: ['sf-depth-1'], hasChild: ['sf-chip'], ...one }).selector,
		'.sf-depth-1:has(> .sf-chip)',
	)
	assert.equal(
		shapeOf({ classes: ['sf-depth-1'], has: ['sf-chip', 'sf-on-hover'], ...one }).selector,
		'.sf-depth-1:has(.sf-chip.sf-on-hover:hover)',
	)
})

test("in any state, the styled element's states are left out; the other element's stay", () => {
	assert.equal(
		shapeOf({ classes: ['sf-on-hover', 'sf-chip'], inAnyState: true, ...one }).selector,
		'.sf-chip.sf-on-hover',
	)
	assert.equal(
		shapeOf({ classes: ['sf-on-active'], inAnyState: true, inside: ['sf-on-hover'], ...one })
			.selector,
		'.sf-on-hover:hover .sf-on-active',
	)
	assert.equal(shapeOf({ classes: ['sf-on-hover'], inAnyState: true, ...one }).layer, 'sf-state')
})

test("the layer is the highest class's over both elements, sl- classes not counting", () => {
	assert.equal(
		shapeOf({ classes: ['sf-chip'], inside: ['sf-depth-1'], ...one }).layer,
		'sf-bundle',
	)
	assert.equal(shapeOf({ classes: ['sl-stack'], ...one }).layer, 'sf-element')
	assert.equal(shapeOf({ classes: ['sl-stack', 'sf-depth-1'], ...one }).layer, 'sf-bundle')
	assert.equal(
		shapeOf({ classes: ['sf-depth-1'], has: ['sf-on-hover'], ...one }).layer,
		'sf-state',
	)
})

test("a rule for keyboard focus is in the states' layer, whatever its classes", () => {
	assert.equal(
		shapeOf({ classes: ['sf-is-error'], keyboardFocus: true, ...one }).layer,
		'sf-state',
	)
	assert.equal(shapeOf({ classes: ['sl-stack'], keyboardFocus: true, ...one }).layer, 'sf-state')
})

test('the order is the highest order number over the same classes', () => {
	const chip = classes.get('sf-chip').order
	assert.ok(chip > 0)
	assert.equal(shapeOf({ classes: ['sf-depth-1'], inside: ['sf-chip'], ...one }).order, chip)
	assert.equal(shapeOf({ classes: ['sf-depth-1'], ...one }).order, 0)
})
