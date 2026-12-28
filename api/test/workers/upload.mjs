// GET /uploads/<id> (src/server/upload.ts) on a Worker, which has KV and the edge cache. A PUT
// stores a file to ask for.
import { upload } from '../../dist/server/upload.js'

export default {
	async fetch(request, env, context) {
		const { pathname } = new URL(request.url)
		const id = pathname.split('/')[2]
		if (request.method === 'PUT') {
			await env.PICTURES.put(id, await request.arrayBuffer(), {
				metadata: { contentType: 'image/png' },
			})
			return new Response(null, { status: 204 })
		}
		return upload(request, env, (promise) => context.waitUntil(promise), id)
	},
}
