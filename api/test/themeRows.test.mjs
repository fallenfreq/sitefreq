// From api/: pnpm test, which builds dist/ first. A theme file made into rows without a database
// (T-224): what can't become rows is reported, every case of it, and then there are no rows (T-180).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LONGEST_SHAPE_KEY } from '../dist/domain/shapeKey.js'
import { themeRowsOf } from '../dist/domain/themeRows.js'
import { root } from './themeFiles.mjs'

const px = (value) => ({ value, unit: 'px' })
const main = {
	engines: { sitefreq: '>=1.0.0' },
	id: '00000000-0000-4000-8000-0000000000d1',
	name: 'Main',
	class: 'theme-main',
	version: '1.0.0',
	parts: { glow: { label: 'Glow', type: '<length>', default: px(1) } },
	rules: [{ classes: ['sf-chip'], parts: { glow: { value: px(2) } } }],
}
const withRules = (rules) => ({ ...main, rules })
// What's reported of a file, each piece and why, having checked it's said as lost and gives no rows.
const reported = (file) => {
	const made = themeRowsOf(file)
	assert.equal(made.rows, undefined)
	return made.findings.map(({ themeId, theme, piece, outcome, cause }) => {
		assert.deepEqual([themeId, theme, outcome], [file.id, file.name, 'leftOut'])
		return `${piece}: ${cause}`
	})
}

test('a shape twice is reported, whatever order its classes are written in', () => {
	const rule = root.rules.find(({ classes }) => classes.length > 1)
	const again = { ...rule, classes: rule.classes.toReversed() }
	const [found, ...rest] = reported({ ...root, rules: [...root.rules, again] })
	assert.match(found, /^the rule for .*: An earlier rule of the theme styles the same elements$/)
	assert.deepEqual(rest, [])
})

test('everything that can’t become rows is reported, each at its piece', () => {
	assert.deepEqual(
		reported({
			...main,
			tokens: { '--sf-text-xl': { value: { part: 'gone' } } },
			parts: {
				...main.parts,
				twice: {
					label: 'Twice',
					type: '<length>',
					// Read twice, reported once.
					formula: [{ part: 'gone' }, { part: 'gone' }, { parentPart: 'far' }],
				},
			},
			madeProperties: { width: { value: { part: 'gone' } } },
			rules: [
				{
					classes: ['sf-chip'],
					parts: { gone: { value: 1 } },
					parentParts: { glow: { value: null } },
					specParts: { '--sf-gap': { value: { part: 'gone' } } },
					properties: { opacity: { value: { part: 'gone' } } },
					// width's formula is reported at the formula alone.
					makes: ['color', 'width'],
				},
			],
		}),
		[
			"the token --sf-text-xl: It reads the theme's part gone, which it hasn't",
			"the part twice's formula: It reads the theme's part gone, which it hasn't",
			"the part twice's formula: It reads its parent's part far, and the theme has no parent",
			"its formula for width: It reads the theme's part gone, which it hasn't",
			'the rule for .sf-chip: its part gone: The theme has no part gone',
			"the rule for .sf-chip: its parent's part glow: The theme has no parent, so no parent's part glow",
			"the rule for .sf-chip: its spec part --sf-gap: It reads the theme's part gone, which it hasn't",
			"the rule for .sf-chip: its opacity: It reads the theme's part gone, which it hasn't",
			'the rule for .sf-chip: making color: The theme has no formula for color, and no parent that could have one',
		],
	)
})

test('a rule whose shape is too long to store is reported', () => {
	const classes = Array.from({ length: 300 }, (_, at) => `sf-a-long-class-${at}`)
	const [found] = reported(withRules([{ ...main.rules[0], classes }]))
	assert.match(found, new RegExp(`written out: at most ${LONGEST_SHAPE_KEY} are stored$`))
})

test('a child joins a property its parent makes by name', () => {
	const { rows } = themeRowsOf({
		...withRules([{ classes: ['sf-chip'], makes: ['opacity'] }]),
		parent: { id: root.id, versions: `^${root.version}` },
	})
	assert.deepEqual(rows.parentMadeRows, [{ ruleId: rows.ruleRows[0].id, property: 'opacity' }])
	assert.deepEqual(rows.madeRows, [])
})
