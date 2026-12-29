import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { CODE_COLOURS, CODE_SCHEME_NAMES, codeColoursOf } from '../dist/domain/css/codeColours.js'
import { codeSchemesFile } from '../scripts/codeSchemesFile.ts'

// Code's colours (T-323): highlight.js's schemes as data, which a theme names.

test("the schemes are the installed highlight.js's", () => {
	const kept = fs.readFileSync(
		new URL('../src/domain/css/codeSchemes.ts', import.meta.url),
		'utf8',
	)
	assert.equal(kept, codeSchemesFile(), 'run pnpm --filter @sitefreq/api code:schemes')
})

test('every scheme gives every colour the rules read, and nothing else', () => {
	const read = new Set(CODE_COLOURS.match(/(?<=var\()--code-base\w+/g))
	assert.ok(CODE_SCHEME_NAMES.length > 100)
	for (const name of CODE_SCHEME_NAMES) {
		const colours = codeColoursOf(name)
		assert.deepEqual(new Set(colours.map(([colour]) => colour)), read, name)
		for (const [, value] of colours) assert.match(value, /^#[0-9a-f]{6}$/, name)
	}
	assert.equal(codeColoursOf('not-a-scheme'), undefined)
})
