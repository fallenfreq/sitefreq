// From api/: pnpm test, which builds dist/ first. A current drawing's stored pieces (T-306): a page is
// answered drawn only with all of them, and undrawn when the storage can't give one, as just after a
// store (a new copy reaches every place within about a minute) or with the day's reads used up.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withStoredPieces } from '../dist/server/drawnPieces.js'
import { memoryKv } from './memoryKv.mjs'

const drawing = {
	frame: '<main><!--sf-page--><!--/sf-page--></main>',
	partKey: 'page/1/part/a',
	pageData: { text: '{"json":MARKER}', stored: { key: 'page/1/content/1', marker: 'MARKER' } },
	siteDataFingerprint: 'site-data',
}
const read = (stream) => new Response(stream).text()

test('a drawing with all its pieces is answered with them', async () => {
	const { kv } = memoryKv()
	await kv.put(drawing.partKey, '<p>Part</p>')
	await kv.put(drawing.pageData.stored.key, '{"type":"doc"}')
	const drawn = await withStoredPieces(kv, drawing)
	assert.equal(drawn.frame, drawing.frame)
	assert.equal(await read(drawn.part), '<p>Part</p>')
	assert.equal(drawn.pageData.text, drawing.pageData.text)
	assert.equal(drawn.pageData.stream.marker, 'MARKER')
	assert.equal(await read(drawn.pageData.stream.body), '{"type":"doc"}')
})

test("a piece the storage hasn't yet, or no storage, is no drawing", async () => {
	assert.equal(await withStoredPieces(undefined, drawing), null)
	const { kv } = memoryKv()
	await kv.put(drawing.partKey, '<p>Part</p>')
	assert.equal(await withStoredPieces(kv, drawing), null)
})

test('a storage that fails, as with its reads used up, is no drawing', async (t) => {
	const { kv } = memoryKv()
	await kv.put(drawing.pageData.stored.key, '{}')
	const logged = t.mock.method(console, 'error', () => undefined)
	const failing = {
		...kv,
		get: async (key, options) => {
			if (key === drawing.partKey) throw new Error('KV GET failed: 429 Too Many Requests')
			return kv.get(key, options)
		},
	}
	assert.equal(await withStoredPieces(failing, drawing), null)
	assert.equal(logged.mock.callCount(), 1)
})
