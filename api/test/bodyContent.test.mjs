// From api/: pnpm test, which builds dist/ first. Stored drawings hold body content only (T-279, rule
// 8): the check runs on a Worker (wrangler's own, locally), as only a Worker has the HTML reader.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { unstable_dev } from 'wrangler'
import { DRAWING_END_MARK } from '../dist/domain/drawingCut.js'

let worker
before(async () => {
	worker = await unstable_dev(
		fileURLToPath(new URL('workers/bodyContent.mjs', import.meta.url)),
		{
			compatibilityDate: '2024-08-29',
			experimental: { disableExperimentalWarning: true },
			logLevel: 'error',
		},
	)
})
after(() => worker?.stop())

const fault = async (html) =>
	(await worker.fetch('http://drawing.test/', { method: 'POST', body: html })).json()
const metadata = (element) => ({ kind: 'metadata-content', element })
const OPEN = { kind: 'open-at-end' }

test("HTML's metadata content is found, wherever it is", async () => {
	assert.deepEqual(await fault('<p>Words</p><script>alert(1)</script>'), metadata('script'))
	assert.deepEqual(
		await fault('<div><meta http-equiv="refresh" content="0; url=/elsewhere"></div>'),
		metadata('meta'),
	)
	for (const name of ['base', 'link', 'noscript', 'style', 'template', 'title'])
		assert.deepEqual(await fault(`<main><${name}></${name}></main>`), metadata(name), name)
})

test("a script or style counts in an SVG or MathML too, as does a title outside an SVG's own", async () => {
	assert.deepEqual(await fault('<svg><script>alert(1)</script></svg>'), metadata('script'))
	assert.deepEqual(await fault('<svg><style>* { color: red }</style></svg>'), metadata('style'))
	assert.deepEqual(await fault('<math><style>* { color: red }</style></math>'), metadata('style'))
	assert.deepEqual(await fault('<math><title>Sum</title></math>'), metadata('title'))
	assert.deepEqual(
		await fault('<svg><foreignObject><title>Page</title></foreignObject></svg>'),
		metadata('title'),
	)
})

test("body content is passed, an SVG's own title and comments included", async () => {
	assert.equal(await fault('<!--sf-page--><p>Words</p><!--/sf-page-->'), null)
	assert.equal(
		await fault('<svg viewBox="0 0 1 1"><title>Home</title><path d="M0 0"/></svg><p>Words</p>'),
		null,
	)
	assert.equal(await fault('<p>script, style and title as words</p>'), null)
	assert.equal(await fault('<textarea>Words</textarea><svg><![CDATA[x]]></svg>'), null)
	// An element left open is closed by the page around it: it swallows nothing.
	assert.equal(await fault('<div><p>Words'), null)
})

test('a drawing that leaves something open to swallow what follows it is found', async () => {
	// A tag left open would take the page's next tag as its attributes.
	assert.deepEqual(await fault('<p>a</p><script src=//evil.example/x.js '), metadata('script'))
	assert.deepEqual(await fault('<p>a</p><img src=x onerror=alert(1) '), OPEN)
	assert.deepEqual(await fault('<p>a</p><img'), OPEN)
	assert.deepEqual(await fault('<p>a</p></div'), OPEN)
	assert.deepEqual(await fault('<p title="a'), OPEN)
	for (const open of ['<!--', '<!', '<?x', '<!DOCTYPE', '<svg><![CDATA[x'])
		assert.deepEqual(await fault(`<p>a</p>${open}`), OPEN, open)
	for (const name of ['textarea', 'plaintext', 'xmp', 'iframe', 'noembed', 'noframes'])
		assert.deepEqual(await fault(`<p>a</p><${name}>`), OPEN, name)
})

test('a drawing holding the mark of where a drawing ends is found', async () => {
	assert.deepEqual(await fault(`<p>a</p><!--${DRAWING_END_MARK}--><img src="x`), {
		kind: 'holds-end-mark',
	})
})
