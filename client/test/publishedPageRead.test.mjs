// From client/: pnpm test.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import superjson from 'superjson'
import { errorMessage } from '../src/services/errors.ts'
import { connectionDropped, noAnswer } from '../src/services/failureKinds.ts'
import { NoAnswerError, readPublishedPage } from '../src/services/publishedPageRead.ts'

// A published page read from its own address (T-306): what each answer, or none, becomes. The
// address is the browser's own origin's, so the stand-in fetch is given its path.

const realFetch = globalThis.fetch
afterEach(() => {
	globalThis.fetch = realFetch
})
const answering = (respond) => {
	const asked = []
	globalThis.fetch = async (url, options) => {
		asked.push({ url, options })
		return respond(options)
	}
	return asked
}

test('a found page is read back as the server wrote it, from its address, without the cookie', async () => {
	const page = {
		slug: 'ελλάδα',
		updatedAt: new Date('2026-12-29T12:00:00Z'),
		content: { type: 'doc' },
	}
	const asked = answering(() => new Response(superjson.stringify(page)))
	assert.deepEqual(await readPublishedPage('ελλάδα', 1000), page)
	assert.equal(asked[0].url, `/page-content/${encodeURIComponent('ελλάδα')}`)
	assert.equal(asked[0].options.credentials, 'omit')
})

test("a page's slug of several parts is read from as many parts of the address", async () => {
	const asked = answering(() => new Response(superjson.stringify(null)))
	await readPublishedPage('guide/café', 1000)
	assert.equal(asked[0].url, `/page-content/guide/${encodeURIComponent('café')}`)
})

test("a page not there is null; any other answer is no answer, as a call's from before tRPC is, not asked again", async () => {
	answering(() => new Response(superjson.stringify(null)))
	assert.equal(await readPublishedPage('gone', 1000), null)
	// Cloudflare's own page when the server ran out of time.
	answering(() => new Response('<html>Error 1102</html>', { status: 503 }))
	const failed = await readPublishedPage('broken', 1000).catch((error) => error)
	assert.ok(failed instanceof NoAnswerError)
	assert.ok(!connectionDropped(failed))
	assert.equal(errorMessage(failed), "Couldn't get an answer from the server. Please try again.")
})

test('a dropped connection is no answer, asked again as a call is; the time limit is no answer too', async () => {
	answering(() => Promise.reject(new TypeError('Failed to fetch')))
	const dropped = await readPublishedPage('about', 1000).catch((error) => error)
	assert.ok(noAnswer(dropped))
	assert.ok(connectionDropped(dropped))
	assert.equal(errorMessage(dropped), "Couldn't get an answer from the server. Please try again.")

	answering(
		(options) =>
			new Promise((_, failed) =>
				options.signal.addEventListener('abort', () => failed(options.signal.reason)),
			),
	)
	const late = await readPublishedPage('about', 10).catch((error) => error)
	assert.ok(noAnswer(late))
	assert.ok(!connectionDropped(late))
})
