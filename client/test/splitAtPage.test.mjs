// A page frame's content in the two documents it's drawn as (T-300).
import { FRAME_PAGE_ID } from '@sitefreq/shared/pageFrames'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { splitAtPage } from '../src/pageFrames/splitAtPage.ts'

const place = { type: FRAME_PAGE_ID }
const block = (type, ...content) => ({ type, content })
const doc = (...content) => ({ type: 'doc', content })
const nav = block('nav')
const footer = block('footer')
const columns = block('columns', block('div'), block('card', place))

test('a frame is split below the block the page is in, however deep', () => {
	assert.deepEqual(splitAtPage(doc(nav, place, footer)), {
		toPage: doc(nav, place),
		below: doc(footer),
		isPageTopLevel: true,
	})
	assert.deepEqual(splitAtPage(doc(nav, columns)), {
		toPage: doc(nav, columns),
		below: null,
		isPageTopLevel: false,
	})
})

test('content with no place for a page is no frame', () => {
	for (const content of [null, 'text', {}, { type: 'doc' }, doc(null), doc(nav)])
		assert.equal(splitAtPage(content), null)
})
