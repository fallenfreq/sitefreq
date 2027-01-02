// Sends an email through the mail account it's given, or through the Worker's binding without one, or
// says why not, on a Worker: only there do the connections and bindings go as they do on a site
// (emailOnWorkers.test.mjs).
import { cloudflareSender } from '../../dist/providers/cloudflareEmail.js'
import { smtp } from '../../dist/providers/smtp.js'

export default {
	async fetch(request, env) {
		const { account, message } = await request.json()
		try {
			await (account ? smtp(account) : cloudflareSender(env.EMAIL)).send(message)
			return Response.json('Sent')
		} catch (error) {
			return Response.json(`${error.name}: ${error.message}`)
		}
	},
}
