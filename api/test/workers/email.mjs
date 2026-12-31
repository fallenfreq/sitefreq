// Sends an email through the mail account it's given, or says why not, on a Worker: only there do the
// connections go as they do on a site (emailOnWorkers.test.mjs).
import { smtp } from '../../dist/providers/smtp.js'

export default {
	async fetch(request) {
		const { account, message } = await request.json()
		try {
			await smtp(account).send(message)
			return Response.json('Sent')
		} catch (error) {
			return Response.json(`${error.name}: ${error.message}`)
		}
	},
}
