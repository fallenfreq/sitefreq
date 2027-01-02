// From shared/: pnpm test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preferTableForPinnedHeadings } from '../rules/preferTableForPinnedHeadings.ts'
import { checkHtml } from './checkHtml.mjs'

const message =
	"Pinned headings in a grid don't join into one band as it scrolls. Use a table for rows and columns with pinned headings"

test('a pinned child of a grid, columns or a row of a grid is a result', () => {
	const page = `<div class="sl-columns sl-scroll-x">
	<div class="sl-pin-left">Name</div>
	<div>One</div>
</div>
<div class="sl-grid"><div class="sl-pin-top">Head</div></div>
<div class="sl-split"><div class="sl-row"><span class="sl-pin-left">Key</span><span>Value</span></div></div>`
	assert.deepEqual(checkHtml(preferTableForPinnedHeadings, page), [
		{ message, lines: [2] },
		{ message, lines: [5] },
		{ message, lines: [6] },
	])
})

test('a pinned child of a split or a stack, or a pinned table cell, is no result', () => {
	const page = `<div class="sl-split sl-scroll-x"><div class="sl-pin-left">1</div><div>Code</div></div>
<div class="sl-stack"><h2 class="sl-pin-top">Heading</h2><p>Text</p></div>
<table class="sf"><tr><th class="sf sl-pin-left">Name</th><td class="sf">One</td></tr></table>`
	assert.deepEqual(checkHtml(preferTableForPinnedHeadings, page), [])
})
