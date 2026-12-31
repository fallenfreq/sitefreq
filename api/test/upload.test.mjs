// From api/: pnpm test, which builds dist/ first. How an uploaded picture is answered (T-302), on a
// Worker (wrangler's own, locally), as only a Worker has KV and the edge cache.
import { uploadAddress } from '@sitefreq/shared/uploads'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { unstable_dev } from 'wrangler'

let worker
before(async () => {
	worker = await unstable_dev(fileURLToPath(new URL('workers/upload.mjs', import.meta.url)), {
		compatibilityDate: '2026-12-01',
		kv: [{ binding: 'PICTURES', id: 'pictures' }],
		persist: false,
		experimental: { disableExperimentalWarning: true },
		logLevel: 'error',
	})
})
after(() => worker?.stop())
const ask = (path, init) => worker.fetch(`http://pictures.test${path}`, init)

test('a picture is answered as its type, kept for good, and can run nothing', async () => {
	const address = uploadAddress(randomUUID())
	await ask(address, { method: 'PUT', body: 'a picture' })
	for (const time of ['from storage', 'from the cache']) {
		const answer = await ask(address)
		assert.equal(answer.status, 200, time)
		assert.equal(await answer.text(), 'a picture', time)
		assert.equal(answer.headers.get('Content-Type'), 'image/png', time)
		assert.equal(answer.headers.get('X-Content-Type-Options'), 'nosniff', time)
		// An SVG opened by itself runs nothing and fetches nothing, and still shows its colours.
		assert.equal(
			answer.headers.get('Content-Security-Policy'),
			"default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; sandbox",
			time,
		)
		assert.match(answer.headers.get('Cache-Control'), /max-age=31536000, immutable/)
	}
})

test("one that isn't there is a 404 nothing keeps, and is answered once it's stored", async () => {
	const address = uploadAddress(randomUUID())
	const missing = await ask(address)
	assert.equal(missing.status, 404)
	assert.equal(missing.headers.get('Cache-Control'), 'no-store')
	await missing.text()
	await ask(address, { method: 'PUT', body: 'now' })
	assert.equal((await ask(`${address}?again`)).status, 200)
	for (const path of ['/uploads/', '/uploads/not-an-id', `${address}x`]) {
		const answer = await ask(path)
		assert.equal(answer.status, 404, path)
		await answer.text()
	}
})
