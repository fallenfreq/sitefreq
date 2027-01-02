// Sends an email through the mail account it's given, or without one through the Worker's binding as
// the site finds it, or says why not, on a Worker: only there do the connections and bindings go as
// they do on a site (emailOnWorkers.test.mjs).
import { senderFor } from '../../dist/email/index.js'

export default {
	async fetch(request, env) {
		const { account, message } = await request.json()
		try {
			const way = account ? { sentWith: 'mailAccount', account } : { sentWith: 'cloudflare' }
			await senderFor(way, env).send(message)
			return Response.json('Sent')
		} catch (error) {
			return Response.json(`${error.name}: ${error.message}`)
		}
	},
}
