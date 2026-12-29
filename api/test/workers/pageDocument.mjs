// A drawn page document (src/server/pageDocument/document.ts) on a Worker, which has the HTML
// rewriter and the streams it takes: each request's body says what to make, and its stored pieces
// come in as streams.
import { pageDocument } from '../../dist/server/pageDocument/document.js'
import { newMarker, textWithStreams } from '../../dist/server/textWithStreams.js'

const stream = (text) => new Response(text).body
export default {
	async fetch(request, _env, context) {
		const ask = await request.json()
		const waitUntil = (promise) => context.waitUntil(promise)
		if (ask.textWithStreams) {
			const [first, second] = [newMarker(), newMarker()]
			const text = ask.text.replaceAll('FIRST', first).replaceAll('SECOND', second)
			try {
				return new Response(
					textWithStreams(
						text,
						[
							{ marker: second, body: stream('2') },
							{ marker: first, body: stream('1') },
						],
						waitUntil,
					),
				)
			} catch (error) {
				return new Response(error.message, { status: 400 })
			}
		}
		const marker = newMarker()
		return pageDocument(
			ask.shell,
			{
				nonce: 'the-nonce',
				policy: "script-src 'nonce-the-nonce'",
				head: { title: 'About', link: [], meta: [] },
				siteOrigin: 'https://example.com',
				siteData: null,
				status: 200,
				headersOnly: false,
				drawn: {
					frame: ask.frame,
					part: stream(ask.part),
					pageData: {
						text: ask.pageData.replace('CONTENT', marker),
						stream: { marker, body: stream(ask.content) },
					},
				},
			},
			waitUntil,
		)
	},
}
