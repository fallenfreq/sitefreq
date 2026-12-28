// The body content check (src/server/bodyContent.ts) on a Worker, which has the HTML reader it
// takes: each request's body is a drawing, and the answer is why it isn't body content only.
import { bodyContentFault } from '../../dist/server/bodyContent.js'

export default {
	async fetch(request) {
		return Response.json(await bodyContentFault(await request.text()))
	},
}
