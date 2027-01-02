// From api/: pnpm test, which builds dist/ first. Sending through a mail account on a Worker (wrangler's
// own, locally), whose connections aren't Node's, and through its binding for Cloudflare's own email:
// email.test.mjs and emailCloudflare.test.mjs have the rest.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { makeCertificate, PASSWORD, SENDS_FROM, startMailServer } from './mailServer.mjs'

let certificate, stranger, server, worker
before(async () => {
	certificate = makeCertificate()
	stranger = makeCertificate()
	server = await startMailServer(certificate)
	// Wrangler gives its Workers the authorities this names.
	process.env.NODE_EXTRA_CA_CERTS = certificate.authorityFile
	const { unstable_dev } = await import('wrangler')
	worker = await unstable_dev(fileURLToPath(new URL('workers/email.mjs', import.meta.url)), {
		config: fileURLToPath(new URL('workers/email.toml', import.meta.url)),
		compatibilityDate: '2026-12-01',
		compatibilityFlags: ['nodejs_compat'],
		experimental: { disableExperimentalWarning: true },
		logLevel: 'none',
	})
})
after(async () => {
	await worker?.stop()
	await server?.stop()
	certificate?.remove()
	stranger?.remove()
})

const send = async (account = {}) => {
	const response = await worker.fetch('http://email.test/', {
		method: 'POST',
		body: JSON.stringify({
			account: account && {
				server: 'localhost',
				port: server.port,
				userName: 'shop',
				password: PASSWORD,
				...account,
			},
			message: {
				from: { name: 'My shop', address: SENDS_FROM },
				to: ['someone@example.test'],
				subject: 'Hello',
				text: 'Words',
			},
		}),
	})
	return response.json()
}

test('an email is sent, over a connection made secure', async () => {
	assert.equal(await send(), 'Sent')
	const [{ to, email }] = server.received
	assert.deepEqual(to, ['someone@example.test'])
	assert.match(email, /^Subject: Hello\r$/m)
})

test('a wrong password says so', async () => {
	assert.equal(
		await send({ password: 'wrong' }),
		'EmailRefused: The mail account refused the user name or password: 535 Wrong password',
	)
})

test('the password is never sent to a server whose certificate is wrong', async () => {
	const other = await startMailServer(stranger)
	assert.equal(
		await send({ port: other.port }),
		`EmailRefused: Couldn't make a secure connection to localhost on port ${other.port}.`,
	)
	assert.deepEqual(other.signedIn, [])
	await other.stop()
})

// An address kept for examples, which nothing answers at, as behind a firewall.
test('a server that never answers is given up on, whichever way it is connected to', async () => {
	const started = Date.now()
	const answers = await Promise.all([465, 587].map((port) => send({ server: '192.0.2.1', port })))
	assert.deepEqual(answers, [
		"EmailRefused: Couldn't make a secure connection to 192.0.2.1 on port 465.",
		"EmailRefused: Couldn't make a secure connection to 192.0.2.1 on port 587.",
	])
	assert.ok(Date.now() - started < 15_000)
})

test("an email is sent through the site's binding, as Wrangler simulates it", async () => {
	assert.equal(await send(null), 'Sent')
})
