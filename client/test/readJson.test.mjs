import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readJson } from '../src/siteData/readJson.ts'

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
		assert.deepEqual(readJson(text), { problem }, JSON.stringify(text))
})
