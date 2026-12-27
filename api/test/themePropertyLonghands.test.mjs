// From the package: node --test 'test/*.test.mjs'. The longhands' file holds what W3C's data of the
// specs makes today (`pnpm properties:longhands` writes it), and telling a logical name from a
// physical one by its words matches that data.
import { THEME_PROPERTIES } from '@sitefreq/design-system/themeProperties'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
	LOGICAL_PROPERTY_GROUPS,
	THEME_PROPERTY_LONGHANDS,
} from '../src/domain/themePropertyLonghands.ts'
import { LONGHANDS_FILE, makeFile, notInWebref } from './themePropertyLonghands.mjs'

test("the longhands' file is up to date: run `pnpm properties:longhands` when this fails", async () => {
	assert.equal(readFileSync(LONGHANDS_FILE, 'utf8'), await makeFile())
})

test("every property a theme may set is in W3C's data", () => {
	assert.deepEqual(notInWebref(), [])
	assert.deepEqual(
		Object.keys(THEME_PROPERTY_LONGHANDS),
		THEME_PROPERTIES.map(({ name }) => name),
	)
})

// A group pairs each logical property with a physical one, whatever the writing direction: if the
// words misread a name, its group splits unevenly.
test('each group splits into equal logical and physical halves', () => {
	for (const [group, { logical, physical }] of Object.entries(LOGICAL_PROPERTY_GROUPS))
		assert.equal(logical.length, physical.length, group)
	assert.deepEqual(LOGICAL_PROPERTY_GROUPS.size, {
		logical: ['block-size', 'inline-size'],
		physical: ['height', 'width'],
	})
})

test('a shorthand or a legacy name counts as the longhands it sets; a longhand as itself', () => {
	assert.deepEqual(THEME_PROPERTY_LONGHANDS['padding-top'], ['padding-top'])
	assert.deepEqual(THEME_PROPERTY_LONGHANDS.overflow, ['overflow-x', 'overflow-y'])
	assert.deepEqual(THEME_PROPERTY_LONGHANDS['white-space'], [
		'white-space-collapse',
		'text-wrap-mode',
	])
	assert.deepEqual(THEME_PROPERTY_LONGHANDS['word-wrap'], ['overflow-wrap'])
})
