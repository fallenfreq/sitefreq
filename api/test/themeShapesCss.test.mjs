// From api/: pnpm test, which builds dist/ first. A theme's rules as shapes: the selector, the
// layer and order each is written in, and what its block declares, as T-190's plan says.
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ThemePartsCss } from '../dist/domain/css/themePartsCss.js'
import { themeShapes } from '../dist/domain/css/themeShapesCss.js'
import { dark, root } from './themeFiles.mjs'

const classes = new Map(
	VOCABULARY.map(({ name, kind, cascadeOrder, pseudo }) => [
		name,
		{ kind, order: cascadeOrder ?? 0, pseudoClasses: pseudo ? [pseudo] : [] },
	]),
)

const px = (value) => ({ value, unit: 'px' })
const base = {
	format: 1,
	id: '00000000-0000-4000-8000-000000000001',
	name: 'Base',
	class: 'theme-base',
	version: '1',
	parts: { fill: { label: 'Fill', type: '<color>' } },
	madeProperties: { 'background-color': { value: { firstSet: [{ part: 'fill' }, 'white'] } } },
}
const child = {
	format: 1,
	id: '00000000-0000-4000-8000-000000000002',
	name: 'Child',
	class: 'theme-child',
	version: '1',
	parent: base.id,
}

const shapesOf = (rules, file = base) => {
	const theme = { ...file, rules }
	const files = [theme.id === base.id ? theme : base, ...(theme.id === base.id ? [] : [theme])]
	return themeShapes(
		theme,
		new Map(files.map((f) => [f.id, f])),
		new ThemePartsCss(files),
		classes,
	)
}
const shapeOf = (rule, file) => shapesOf([rule], file)[0]
const one = { properties: { opacity: { value: 1 } } }

test('every rule of Root and Dark is a shape', () => {
	const files = new Map([root, dark].map((f) => [f.id, f]))
	const parts = new ThemePartsCss([root, dark])
	for (const file of [root, dark])
		assert.equal(themeShapes(file, files, parts, classes).length, file.rules.length)
})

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

test("a shape joins a made property with its formula, its own theme's or its parent's", () => {
	const own = shapeOf({
		classes: ['sf-depth-1'],
		parts: { fill: { value: 'red' } },
		makes: ['background-color'],
	})
	assert.deepEqual(own.declarations, [
		['--sfp-theme-base_fill', 'red'],
		['background-color', 'var(--sfp-theme-base_fill, white)'],
	])
	const childs = shapeOf({ classes: ['sf-depth-1'], makes: ['background-color'] }, child)
	assert.deepEqual(childs.declarations, [
		['background-color', 'var(--sfp-theme-base_fill, white)'],
	])
	assert.throws(() => shapeOf({ classes: ['sf-depth-1'], makes: ['color'] }), /makes color/)
})

test("a made mask shows only what all its layers show: Root's scroll fades", () => {
	const files = new Map([root, dark].map((f) => [f.id, f]))
	const fades = themeShapes(root, files, new ThemePartsCss([root, dark]), classes).filter(
		({ declarations }) => declarations.some(([name]) => name === 'mask-image'),
	)
	assert.ok(fades.length > 0)
	for (const { declarations } of fades)
		assert.ok(
			declarations.some(([name, css]) => name === 'mask-composite' && css === 'intersect'),
		)
})

test('a decoration placed against its box names the box, without the decoration', () => {
	const placed = shapeOf({
		classes: ['sf-depth-1'],
		decoration: 'after',
		properties: { position: { value: 'absolute' }, inset: { value: px(0) } },
	})
	assert.equal(placed.placesDecorationIn, '.sf-depth-1')
	assert.equal(
		shapeOf({ classes: ['sf-depth-1'], decoration: 'after', ...one }).placesDecorationIn,
		undefined,
	)
	assert.equal(
		shapeOf({ classes: ['sf-depth-1'], properties: { position: { value: 'absolute' } } })
			.placesDecorationIn,
		undefined,
	)
})

test('a class not on the list is refused', () => {
	const unknown = new Map(classes)
	unknown.delete('sf-depth-1')
	assert.throws(
		() =>
			themeShapes(
				{ ...base, rules: [{ classes: ['sf-depth-1'], ...one }] },
				new Map([[base.id, base]]),
				new ThemePartsCss([base]),
				unknown,
			),
		/sf-depth-1/,
	)
})
