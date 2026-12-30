// The empty paragraph the editor keeps at a page's end isn't saved (T-300).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { contentToSave } from '../src/editor/contentToSave.ts'

const empty = { type: 'paragraph', attrs: { style: null, class: '', id: null } }
const words = { type: 'paragraph', content: [{ type: 'text', text: 'Words' }] }
const card = { type: 'card', content: [empty] }
const saved = (...content) => contentToSave({ type: 'doc', content }).content

test("the empty paragraph after a page's last block isn't saved; one after a paragraph is the author's", () => {
	assert.deepEqual(saved(card, empty), [card])
	assert.deepEqual(saved(card, empty, empty), [card, empty, empty])
	assert.deepEqual(saved(words, empty), [words, empty])
	assert.deepEqual(saved(empty, words), [empty, words])
	assert.deepEqual(saved(card), [card])
})

test('saved again, a page stays as it was', () => {
	for (const page of [[card, empty], [words, empty, empty], [card, empty, empty], [empty]]) {
		const once = saved(...page)
		assert.deepEqual(saved(...once), once)
	}
})

test('one with a setting of its own is kept, and so is a page of nothing else', () => {
	const spaced = { type: 'paragraph', attrs: { style: 'margin-top: 1rem', class: '', id: null } }
	assert.deepEqual(saved(card, spaced), [card, spaced])
	assert.deepEqual(saved(empty), [empty])
	assert.deepEqual(contentToSave({ type: 'doc' }).content, [{ type: 'paragraph' }])
})
