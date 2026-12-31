// A mail server here, for the checks of sending email: it takes one password, and keeps what it's sent.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SMTPServer } from 'smtp-server'

export const PASSWORD = 'the right password'
/** Who it lets an email be from. */
export const SENDS_FROM = 'shop@example.test'

/** A certificate for `localhost` and the authority that signed it, made here so no key is kept with
 * the code. `remove` takes the files away. */
export function makeCertificate() {
	const folder = mkdtempSync(join(tmpdir(), 'mail-server-'))
	const file = (name) => join(folder, name)
	const openssl = (...words) => execFileSync('openssl', words, { stdio: 'ignore', cwd: folder })
	openssl(
		...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=Tests'],
		...['-addext', 'keyUsage=critical,keyCertSign', '-keyout', 'ca.key', '-out', 'ca.pem'],
	)
	openssl(
		...['req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=localhost'],
		...['-keyout', 'key.pem', '-out', 'asked.csr'],
	)
	writeFileSync(file('for'), 'subjectAltName=DNS:localhost\nextendedKeyUsage=serverAuth\n')
	openssl(
		...['x509', '-req', '-in', 'asked.csr', '-CA', 'ca.pem', '-CAkey', 'ca.key'],
		...['-CAcreateserial', '-days', '1', '-extfile', 'for', '-out', 'cert.pem'],
	)
	return {
		key: readFileSync(file('key.pem'), 'utf8'),
		cert: readFileSync(file('cert.pem'), 'utf8'),
		authority: readFileSync(file('ca.pem'), 'utf8'),
		authorityFile: file('ca.pem'),
		remove: () => rmSync(folder, { recursive: true }),
	}
}

export async function startMailServer({ key, cert }, options = {}) {
	const signedIn = []
	const received = []
	const server = new SMTPServer({
		key,
		cert,
		onAuth({ username, password }, _, answer) {
			signedIn.push({ username, password })
			if (password === PASSWORD) answer(null, { user: username })
			else answer(new Error('Wrong password'))
		},
		onMailFrom({ address }, _, answer) {
			answer(address === SENDS_FROM ? null : new Error('Not an address of yours'))
		},
		onData(stream, { envelope }, answer) {
			const chunks = []
			stream.on('data', (chunk) => chunks.push(chunk))
			stream.on('end', () => {
				const to = envelope.rcptTo.map(({ address }) => address)
				received.push({ to, email: Buffer.concat(chunks).toString() })
				answer()
			})
		},
		...options,
	})
	server.on('error', () => {
		// A client that leaves as it refuses the certificate is an error here.
	})
	await new Promise((done) => server.listen(0, 'localhost', done))
	return {
		port: server.server.address().port,
		/** Each sign-in tried. */
		signedIn,
		/** Each email it took: who to, and its text. */
		received,
		stop: () => new Promise((done) => server.close(done)),
	}
}
