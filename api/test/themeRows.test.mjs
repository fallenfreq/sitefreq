// From api/: pnpm test, which builds dist/ first. A theme file made into rows without a database
// (T-224): what can't become rows throws, before anything is written.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { themeRowsOf } from '../dist/domain/themeRows.js'
import { root } from './themeFiles.mjs'

const main = {
	engines: { sitefreq: '>=1.0.0' },
	id: '00000000-0000-4000-8000-0000000000d1',
	name: 'Main',
	class: 'theme-main',
	version: '1.0.0',
	parts: { glow: { label: 'Glow', type: '<length>', default: { value: 1, unit: 'px' } } },
	rules: [{ classes: ['sf-chip'], parts: { glow: { value: { value: 2, unit: 'px' } } } }],
}
const withRules = (rules) => ({ ...main, rules })

test('a shape twice throws, whatever order its classes are written in', () => {
	const rule = root.rules.find(({ classes }) => classes.length > 1)
	const again = { ...rule, classes: rule.classes.toReversed() }
	assert.throws(
		() => themeRowsOf({ ...root, rules: [...root.rules, again] }),
		/Root has the rule .* twice/,
	)
})

test('a setting or read of a part the theme hasn’t throws', () => {
	assert.throws(
		() => themeRowsOf(withRules([{ classes: ['sf-chip'], parts: { gone: { value: 1 } } }])),
		/Main sets the part gone, which it hasn't/,
	)
	assert.throws(
		() =>
			themeRowsOf(
				withRules([
					{ classes: ['sf-chip'], properties: { opacity: { value: { part: 'gone' } } } },
				]),
			),
		/reads the theme's part gone, which it hasn't/,
	)
})

test('a main theme has no parent’s part to set or read', () => {
	assert.throws(
		() =>
			themeRowsOf(withRules([{ classes: ['sf-chip'], parentParts: { glow: { value: 1 } } }])),
		/Main sets the parent's part glow, which it hasn't/,
	)
	assert.throws(
		() =>
			themeRowsOf(
				withRules([
					{
						classes: ['sf-chip'],
						properties: { opacity: { value: { parentPart: 'glow' } } },
					},
				]),
			),
		/reads the parent's part glow, which it hasn't/,
	)
})

test('a main theme joining a property it doesn’t make throws; a child’s joins its parent’s by name', () => {
	const joining = [{ classes: ['sf-chip'], makes: ['opacity'] }]
	assert.throws(
		() => themeRowsOf(withRules(joining)),
		/A rule of Main's makes opacity, which it doesn't make and it has no parent/,
	)
	const rows = themeRowsOf({
		...withRules(joining),
		parent: { id: root.id, versions: '^2.131.0' },
	})
	assert.deepEqual(rows.parentMadeRows, [{ ruleId: rows.ruleRows[0].id, property: 'opacity' }])
	assert.deepEqual(rows.madeRows, [])
})
