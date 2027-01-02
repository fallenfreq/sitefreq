// From shared/: pnpm test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preferPlainBoxAroundPinnedLayout } from '../rules/preferPlainBoxAroundPinnedLayout.ts'
import { checkHtml } from './checkHtml.mjs'

const message =
	"This layout's pinned items can't cover the gaps beside them while the layout is pinned too. Pin a plain box around the layout, not the layout itself"

test('a pinned layout with a pinned item of its own is a result, in a layout or not', () => {
	const page = `<div class="sl-stack sl-scroll-y">
	<div class="sl-cluster sl-scroll-x sl-pin-top"><span class="sl-pin-left">A</span><span>B</span></div>
	<p>Text</p>
</div>
<div class="sl-scroll-y"><div class="sl-cluster sl-pin-top"><span class="sl-pin-left">D</span></div></div>`
	assert.deepEqual(checkHtml(preferPlainBoxAroundPinnedLayout, page), [
		{ message, lines: [2] },
		{ message, lines: [5] },
	])
})

test('the same in a plain pinned box, or a pinned layout with no pinned items, is no result', () => {
	const page = `<div class="sl-stack sl-scroll-y">
	<div class="sl-pin-top"><div class="sl-cluster sl-scroll-x"><span class="sl-pin-left">A</span><span>B</span></div></div>
	<div class="sl-cluster sl-pin-top"><span>C</span></div>
</div>`
	assert.deepEqual(checkHtml(preferPlainBoxAroundPinnedLayout, page), [])
})
