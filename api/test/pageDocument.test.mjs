// From api/: pnpm test, which builds dist/ first. A drawn page's document with its stored pieces
// streamed in (T-306), on a Worker (wrangler's own, locally), as only a Worker has the HTML rewriter
// and its streams.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { unstable_dev } from 'wrangler'
import { DRAWING_END_MARK, joinDrawing } from '../dist/domain/drawingCut.js'
import { scriptSafeJson } from '../dist/domain/drawingKeys.js'

let worker
before(async () => {
	worker = await unstable_dev(
		fileURLToPath(new URL('workers/pageDocument.mjs', import.meta.url)),
		{
			compatibilityDate: '2024-08-29',
			experimental: { disableExperimentalWarning: true },
			logLevel: 'error',
		},
	)
})
after(() => worker?.stop())

const ask = (body) =>
	worker.fetch('http://page.test/', { method: 'POST', body: JSON.stringify(body) })

const SHELL =
	'<!doctype html><html><head><title>Site</title><script type="module" nonce="sitefreq-nonce" src="/app.js"></script></head>'
	+ '<body><div id="app"><p>Loading…</p></div></body></html>'

test("a drawn page has its stored part between its frame's marks, and its stored content in its data", async () => {
	const frame = '<nav>Home</nav><main><!--sf-page--><!--/sf-page--></main>'
	const part = '<p>Words $& "quoted"</p>'.repeat(2000)
	const content = scriptSafeJson(JSON.stringify({ type: 'doc', text: '</script> $&' }))
	const answer = await ask({
		shell: SHELL,
		frame,
		part,
		pageData: '{"json":{"page":{"content":CONTENT}}}',
		content,
	})
	assert.equal(answer.status, 200)
	const html = await answer.text()
	assert.ok(
		html.includes(
			`<div id="app" data-server-drawn="">${joinDrawing({ frame, part })}<!--${DRAWING_END_MARK}--></div>`,
		),
	)
	assert.ok(
		html.includes(
			`<script type="application/json" id="sitefreq-page-data">{"json":{"page":{"content":${content}}}}</script>`,
		),
	)
	assert.ok(html.includes('nonce="the-nonce"'))
	assert.ok(!html.includes('sf-stream-'))
})

test('streams go where their markers are, whatever order they come in', async () => {
	const answer = await ask({ textWithStreams: true, text: 'a SECOND b FIRST c' })
	assert.equal(await answer.text(), 'a 2 b 1 c')
})

test('a marker missing or there twice is refused', async () => {
	for (const text of ['a FIRST b', 'FIRST SECOND FIRST'])
		assert.equal((await ask({ textWithStreams: true, text })).status, 400, text)
})
