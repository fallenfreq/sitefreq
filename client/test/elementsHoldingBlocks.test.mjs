// From client/: pnpm test. The elements' list in the shared package is the one the editor's blocks
// and HTML's content model make today (`pnpm elements:blocks` writes it), and answers once for each
// element a theme's rule may name.
import { RULE_ELEMENTS } from '@sitefreq/design-system/elements'
import { HOLDS_BLOCKS_BY_ELEMENT } from '@sitefreq/shared/elementsHoldingBlocks'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { LIST_FILE, editorAnswers, makeList } from './elementsHoldingBlocks.mjs'

test("the elements' list is up to date: run `pnpm elements:blocks` when this fails", async () => {
	assert.equal(readFileSync(LIST_FILE, 'utf8'), await makeList())
})

test("every element a theme's rule may name has exactly one answer, and nothing else has one", () => {
	const listed = Object.keys(HOLDS_BLOCKS_BY_ELEMENT)
	assert.equal(new Set(listed).size, listed.length)
	assert.deepEqual(listed.toSorted(), [...RULE_ELEMENTS].sort())
	for (const holds of Object.values(HOLDS_BLOCKS_BY_ELEMENT))
		assert.equal(typeof holds, 'boolean')
})

// The editor's answers as T-185 tried them on its schema: an element holding a block's text holds
// no blocks, nor does a leaf block's own element; one holding a block's blocks does, whatever HTML
// allows.
test("an element the editor's blocks hold their content in takes the editor's answer", () => {
	const editor = editorAnswers()
	for (const element of ['p', 'h1', 'h2', 'h3', 'code', 'hr', 'img'])
		assert.equal(editor.get(element)?.holds, false, element)
	for (const element of ['blockquote', 'ul', 'ol', 'li', 'tbody', 'tr', 'td', 'th'])
		assert.equal(editor.get(element)?.holds, true, element)
})

// The editor makes only h1–h3, so h4–h6 take HTML's answer; it writes a code block's text in `code`
// and a table's rows in `tbody`, so `pre` and `table` take HTML's too.
test("any other element takes HTML's answer: no blocks only when void or phrasing only", () => {
	const editor = editorAnswers()
	const answers = {
		h4: false,
		h5: false,
		h6: false,
		input: false,
		button: false,
		pre: false,
		a: true,
		table: true,
	}
	for (const [element, holds] of Object.entries(answers)) {
		assert.equal(editor.has(element), false, element)
		assert.equal(HOLDS_BLOCKS_BY_ELEMENT[element], holds, element)
	}
})
