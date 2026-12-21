// From the root: node --test 'test/*.test.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
	loadTickets,
	readTickets,
} from '../.claude/skills/updating-tickets/scripts/readTickets.mjs'

const ROOT = fileURLToPath(new URL('../', import.meta.url))

test('every ticket is well formed, and every ticket it names is there', () => {
	assert.deepEqual(loadTickets(ROOT).problems, [])
})

const ticket = (fields, body = 'Text.') =>
	[
		'---',
		'id: T-001',
		"name: 'A name'",
		'epic: Editor',
		'type: bug',
		'state: unstarted',
		'priority:',
		'created: 2026-12-12',
		'completed:',
		'related: []',
		'---',
		'',
		body,
	]
		.map((line) => {
			const key = line.split(':')[0]
			return key in fields ? `${key}: ${fields[key]}`.trimEnd() : line
		})
		.join('\n')

const problems = (files) => readTickets(files).problems
// A file's name made here: written whole, a test's source would cite a doc that isn't there.
const md = (name) => `${name}.md`

test('a well-formed ticket has no problems, and its name is read from YAML', () => {
	const { tickets, problems } = readTickets([{ file: md('T-001-a-name'), text: ticket({}) }])
	assert.deepEqual(problems, [])
	assert.equal(tickets[0]?.name, 'A name')
	const quoted = readTickets([
		{ file: md('T-001-a-name'), text: ticket({ name: `'It''s "here"'` }) },
	])
	assert.equal(quoted.tickets[0]?.name, `It's "here"`)
})

test('a related list the formatter wraps over several lines is read', () => {
	const wrapped = ticket({}, 'See T-002 and T-003.').replace(
		'related: []',
		'related:\n    [\n        T-002,\n        T-003,\n    ]',
	)
	const other = (number) => ({
		file: md(`T-00${number}-a-name`),
		text: ticket({ id: `T-00${number}` }),
	})
	const { tickets, problems } = readTickets([
		{ file: md('T-001-a-name'), text: wrapped },
		other(2),
		other(3),
	])
	assert.deepEqual(problems, [])
	assert.deepEqual(tickets[0]?.related, ['T-002', 'T-003'])
})

test('a field missing, unknown or not allowed is a problem', () => {
	const one = (fields) => problems([{ file: md('T-001-a-name'), text: ticket(fields) }])
	assert.equal(one({ state: 'closed' }).length, 1)
	assert.equal(one({ type: 'story' }).length, 1)
	assert.equal(one({ priority: 'urgent' }).length, 1)
	assert.equal(one({ created: '2026-02-30' }).length, 1)
	assert.equal(one({ completed: '2026-12-12' }).length, 1, 'completed while not done')
	assert.equal(one({ state: 'done' }).length, 1, 'done without completed')
	assert.deepEqual(one({ state: 'done', completed: '2026-12-13' }), [])
	assert.equal(one({ name: '`code` first' }).length, 1, 'a plain value YAML misreads')
	assert.equal(one({ name: "'Ends.'" }).length, 1)
	assert.equal(one({ id: 'T-002' }).length, 1, "an id that isn't the file's")
	assert.equal(problems([{ file: md('T-001-a-name'), text: 'No front matter' }]).length, 1)
	assert.equal(problems([{ file: md('one'), text: ticket({}) }]).length, 1)
})

test('an ID twice, or a ticket named that is not there, is a problem', () => {
	const file = (number, fields, body) => ({
		file: md(`T-00${number}-a-name`),
		text: ticket({ id: `T-00${number}`, ...fields }, body),
	})
	assert.equal(problems([file(1, {}), { ...file(1, {}), file: md('T-001-another') }]).length, 1)
	assert.equal(problems([file(1, { related: '[T-002]' })]).length, 1)
	assert.equal(problems([file(1, {}, 'See T-009.')]).length, 1)
	assert.equal(problems([file(1, {}, 'See T-002.'), file(2, {})]).length, 1, 'not in related')
	assert.deepEqual(problems([file(1, { related: '[T-002]' }, 'See T-002.'), file(2, {})]), [])
})
