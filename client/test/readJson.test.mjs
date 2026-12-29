import assert from 'node:assert/strict'
import { test } from 'node:test'
import { placeInJson, readJson } from '../src/siteData/readJson.ts'

// JSON as an admin types it on the Data page (T-304): its value, or the line and why.

test('JSON gives its value, and a mistake its line and why', () => {
	assert.deepEqual(readJson('[{ "title": "A" }]'), { value: [{ title: 'A' }] })
	const problems = [
		['', "There's nothing here."],
		[
			'[\n{ "a": 1 }\n{ "b": 2 }\n]',
			'Line 3: a comma, or a closing } or ], is missing before this.',
		],
		[
			'[\n{ "a": 1 },\n]',
			'Line 3: a value belongs here, or the comma before is one too many.',
		],
		[
			'{\n"a": 1,\n}',
			'Line 3: a name in double quotes belongs here, or the comma before is one too many.',
		],
		['{ "a" 1 }', 'Line 1: a colon is missing after the name.'],
		['[{ "a": 1 }', 'Line 1: a ] is missing.'],
		['[{ "a": 1 ]', 'Line 1: a comma, or a closing } or ], is missing before this.'],
		['[{ "a": "one\n}]', 'Line 1: a closing double quote is missing.'],
		['[{ "a": one }]', 'Line 1: this needs double quotes round it, the straight kind.'],
		["[{ 'a': 1 }]", 'Line 1: this needs double quotes round it, the straight kind.'],
		['[“a”]', 'Line 1: this needs double quotes round it, the straight kind.'],
		['[] // a menu', 'Line 1: JSON has no comments.'],
		['[] []', 'Line 1: there is more after the end.'],
	]
	for (const [text, problem] of problems)
		assert.equal(readJson(text).problem?.message, problem, JSON.stringify(text))
})

test('a name written twice in one object is a mistake, and in two objects is not', () => {
	const text = '[{ "a": 1 },\n{ "a": 1, "b": { "a": 2 }, "a": 3 }]'
	const { problem } = readJson(text)
	assert.equal(problem.message, 'Line 2: "a" is here twice.')
	assert.equal(problem.from, text.lastIndexOf('"a"'))
	assert.equal(text.slice(problem.from, problem.to), '"a"')
})

test('a place in JSON is a value, its name, or the start of what should hold it', () => {
	const text = '[{ "titel": "A", "to": "b" }]'
	const at = (path, isName = false) => {
		const { from, to } = placeInJson(text, path, isName)
		return text.slice(from, to)
	}
	assert.equal(at([0, 'to']), '"b"')
	assert.equal(at([0, 'titel'], true), '"titel"')
	assert.equal(at([0, 'title']), '{')
	assert.equal(at([]), text)
})
