// From the package: node --test 'test/*.test.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isTextLooks } from '../textLooks.ts'

// A span read as the page has it: its classes, no id, no inline style.
const span = (classes) => ({ hasId: false, classes: classes.split(' '), properties: [] })

test('a text style is read by its whole name, a colour too (page-format.md, "Text styles")', () => {
	assert.equal(isTextLooks(span('sf-color-danger sf-color-alpha-3 sf-font-2 sf-text-xl')), true)
	assert.equal(isTextLooks(span('sf-color-fg_primary')), true)
	assert.equal(isTextLooks(span('sf-color-anything')), false)
	assert.equal(isTextLooks(span('sf-text-block')), false)
	assert.equal(isTextLooks(span('sf-color-alpha-3')), false)
})
