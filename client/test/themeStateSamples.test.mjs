// From client/: pnpm test. The theme states page has a sample for every element marker but `sf`
// (whose rows are the elements'), and none for a marker the vocabulary hasn't: its marker samples are
// written by hand, as the vocabulary doesn't say which element each goes on.
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MARKER_SAMPLES } from '../src/views/admin/themes/themeStateSamples.ts'

test('the theme states page has a sample for each element marker, and only for those', () => {
	const markers = VOCABULARY.filter(({ kind, name }) => kind === 'element' && name !== 'sf')
		.map(({ name }) => name)
		.toSorted()
	assert.deepEqual(Object.keys(MARKER_SAMPLES).toSorted(), markers)
})

test('each marker sample wears its marker', () => {
	const missing = Object.entries(MARKER_SAMPLES).flatMap(([marker, { classes }]) =>
		classes.includes(marker) ? [] : [marker],
	)
	assert.deepEqual(missing, [])
})
