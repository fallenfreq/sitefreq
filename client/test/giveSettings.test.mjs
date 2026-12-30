// From client/: pnpm test. What a component on a page is given for its settings (T-003).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { giveSettings } from '../src/componentSettings/giveSettings.ts'
import { controlFor } from '../src/componentSettings/settingControl.ts'

const person = {
	type: 'object',
	properties: { name: { type: 'string' }, role: { type: 'string' } },
	required: ['name', 'role'],
}
const takes = {
	team: { type: 'array', items: person },
	columns: { enum: [2, 3, 4] },
	title: { type: 'string' },
	staff: { type: 'number' },
	loud: { type: 'boolean' },
	either: { anyOf: [{ type: 'string' }, { type: 'number' }] },
}
const settings = Object.fromEntries(
	Object.entries(takes).map(([name, takes]) => [name, { takes, isRequired: false }]),
)
const values = {
	team: [{ name: 'Al', role: 'Baker', photo: '/al.jpg' }],
	names: [{ name: 'Al' }],
	home: { columns: 3 },
	company: { phone: '01772 123456', quote: 'say "hi"' },
}
const give = (attributes, its = settings) => giveSettings(its, attributes, values)
const said = (attributes) => give(attributes).faults.map(({ message }) => message)

test('each setting is read by what it takes, and the rest of the block is passed on', () => {
	const { props, faults, canDraw } = give({
		id: 'us',
		class: 'sf-gap-md',
		team: '[{ "name": "Jo", "role": "Cook" }]',
		columns: '3',
		title: '007',
		staff: '12',
		loud: 'true',
		either: '4',
	})
	assert.deepEqual(props, {
		id: 'us',
		class: 'sf-gap-md',
		team: [{ name: 'Jo', role: 'Cook' }],
		columns: 3,
		title: '007',
		staff: 12,
		loud: true,
		either: 4,
	})
	assert.deepEqual([faults, canDraw], [[], true])
})

test('one not set is left out, so its component has its own default', () => {
	assert.deepEqual(give({ id: null, columns: null, title: undefined }).props, { id: null })
})

test("a page saved with a number as a number is read as it's written now", () => {
	assert.deepEqual(give({ columns: 4 }).props, { columns: 4 })
	assert.deepEqual(said({ columns: 9 }), ['columns is 9: it takes 2, 3 or 4.'])
})

test('a whole value of the data goes in any setting, checked by what the setting takes', () => {
	assert.equal(give({ team: '{{team}}' }).props.team, values.team)
	assert.deepEqual(give({ columns: '{{home.columns}}' }).props, { columns: 3 })
	assert.deepEqual(said({ team: '{{names}}' }), ['team, item 1 has no role.'])
	assert.deepEqual(said({ team: '{{gone}}' }), [
		"team is {{gone}}, and the site's data has nothing there.",
	])
})

test("data goes in a setting's text, a list's too, as in a sentence", () => {
	assert.deepEqual(give({ title: 'Call {{company.phone}}' }).props, {
		title: 'Call 01772 123456',
	})
	// Filled once the list is read, so a quote in the data is only a quote.
	assert.deepEqual(give({ team: '[{ "name": "{{company.quote}}", "role": "" }]' }).props, {
		team: [{ name: 'say "hi"', role: '' }],
	})
	const gap = give({ title: 'Call {{gone}}' })
	assert.deepEqual(gap.props, { title: 'Call ' })
	assert.deepEqual(
		gap.faults.map(({ message }) => message),
		["The site's data has no text or number at gone, which title has."],
	)
	// With spaces it names nothing: text is as it's written, and nothing else fits.
	const spaced = give({ title: '{{ company.phone }}', team: '{{ team }}' })
	assert.deepEqual(spaced.props, { title: '{{ company.phone }}' })
	assert.deepEqual(spaced.faults.map(({ message }) => message).sort(), [
		'Saved data is written with no spaces inside: {{company.phone}}.',
		'Saved data is written with no spaces inside: {{team}}.',
	])
})

test("what doesn't fit is said with its place, and isn't given", () => {
	const wrong = give({
		team: '[{ "name": "Al", "role": "Baker" }, { "name": "Jo" }]',
		columns: '9',
	})
	assert.deepEqual(wrong.props, {})
	assert.equal(wrong.canDraw, true)
	assert.deepEqual(
		wrong.faults.map(({ message }) => message),
		['team, item 2 has no role.', 'columns is 9: it takes 2, 3 or 4.'],
	)
	assert.deepEqual(said({ team: '[{}]' }), ['team, item 1 has no name (and 1 more).'])
	assert.match(said({ team: '[{ "name": "Al" ' })[0], /^team isn't right as JSON: /)
	assert.deepEqual(said({ columns: 'wide' }), ['columns is "wide": it takes 2, 3 or 4.'])
})

test("a block without a setting it needs, or with one that doesn't fit, isn't drawn", () => {
	const needs = { team: { takes: takes.team, isRequired: true } }
	const unseen = " Visitors don't see this block until it's right."
	for (const [team, message] of [
		[null, 'It needs team.'],
		['[{ "name": "Jo" }]', 'team, item 1 has no role.'],
	]) {
		const { canDraw, faults } = give({ team }, needs)
		assert.equal(canDraw, false)
		assert.deepEqual(faults, [{ setting: 'team', message: message + unseen }])
	}
	assert.equal(give({ team: '{{team}}' }, needs).canDraw, true)
})

test('the panel shows a value its control can hold there, and any other as text', () => {
	const shownIn = (name, written) => controlFor(takes[name], written).is
	assert.deepEqual(controlFor(takes.columns, '3'), { is: 'choice', values: ['2', '3', '4'] })
	assert.equal(shownIn('columns', null), 'choice')
	assert.equal(shownIn('columns', '9'), 'text')
	assert.equal(shownIn('columns', '{{home.columns}}'), 'text')
	assert.equal(shownIn('staff', '12'), 'number')
	assert.equal(shownIn('staff', '{{staff}}'), 'text')
	// Refused as JSON would, so a number box would show it blank.
	assert.equal(shownIn('staff', '0x10'), 'text')
	assert.equal(shownIn('loud', 'true'), 'yes or no')
	assert.equal(shownIn('loud', 'loud'), 'text')
	assert.equal(shownIn('team', '{{team}}'), 'json')
	assert.equal(shownIn('either', '4'), 'text')
})
