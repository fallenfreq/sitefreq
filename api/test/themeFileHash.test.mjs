// From api/: pnpm test, which builds dist/ first. The file hash is taken from the file made
// from a release's rows (T-224): the order a file is written in never counts, nor do its version and
// author; any value or note does.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { themeReleaseOf } from '../dist/domain/themeRelease.js'
import { dark, root } from './themeFiles.mjs'

const hashOf = async (file) => (await themeReleaseOf(file)).fileHash

// The same object with its keys in the opposite order, all the way down.
const keysReversed = (value) =>
	Array.isArray(value)
		? value.map(keysReversed)
		: typeof value === 'object' && value !== null
			? Object.fromEntries(
					Object.entries(value)
						.toReversed()
						.map(([key, inner]) => [key, keysReversed(inner)]),
				)
			: value

test('a file reordered hashes the same: its keys, its rules and their classes', async () => {
	const reordered = keysReversed(structuredClone(root))
	reordered.rules = reordered.rules.toReversed().map((rule) => ({
		...rule,
		classes: rule.classes.toReversed(),
		...(rule.makes ? { makes: rule.makes.toReversed() } : {}),
	}))
	assert.equal(await hashOf(reordered), await hashOf(root))
})

test('the version and author are left out of it', async () => {
	const { author: _, ...noAuthor } = dark
	assert.equal(await hashOf({ ...noAuthor, version: '9.9.9' }), await hashOf(dark))
})

test('a changed value or a changed note hashes otherwise', async () => {
	const before = await hashOf(dark)
	const value = structuredClone(dark)
	const [token] = Object.keys(value.tokens)
	value.tokens[token] = { ...value.tokens[token], value: 0.5 }
	const note = { ...dark, note: `${dark.note} Changed.` }
	const hashes = [before, await hashOf(value), await hashOf(note)]
	assert.equal(new Set(hashes).size, 3)
	assert.match(before, /^[0-9a-f]{64}$/)
})
