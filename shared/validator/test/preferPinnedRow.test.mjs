// From shared/: pnpm test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preferPinnedRow } from '../rules/preferPinnedRow.ts'
import { checkHtml } from './checkHtml.mjs'

const message =
	'Pin this row to the top or bottom, not its cells: cells pinned there are drawn one by one as content passes under them'

test("a row's cells pinned to the top or bottom are one result per row, a corner heading included", () => {
	const page = `<table class="sf">
	<tr><th class="sf sl-pin-top sl-pin-left">Corner</th><th class="sf sl-pin-top">Name</th></tr>
	<tr><th class="sf sl-pin-left">Row</th><td class="sf">One</td></tr>
	<tr><td class="sf sl-pin-bottom">Total</td><td class="sf">1</td></tr>
</table>`
	assert.deepEqual(checkHtml(preferPinnedRow, page), [
		{ message, lines: [2, 2] },
		{ message, lines: [4] },
	])
})

test("a pinned row's own cells pinned too are a result", () => {
	const page = `<table class="sf">
	<tr class="sl-pin-top"><th class="sf sl-pin-top">Name</th><th class="sf">Size</th></tr>
</table>`
	assert.deepEqual(checkHtml(preferPinnedRow, page), [{ message, lines: [2] }])
})

test('a pinned row, a cell pinned to the side, or a pinned box outside a table is no result', () => {
	const page = `<table class="sf">
	<tr class="sl-pin-top"><th class="sf sl-pin-left">Corner</th><th class="sf">Name</th></tr>
	<tr><th class="sf sl-pin-right">Row</th><td class="sf">One</td></tr>
	<tr class="sl-pin-bottom"><td class="sf">Total</td><td class="sf">1</td></tr>
</table>
<div class="sl-stack"><h2 class="sl-pin-top">Heading</h2><p>Text</p></div>`
	assert.deepEqual(checkHtml(preferPinnedRow, page), [])
})
