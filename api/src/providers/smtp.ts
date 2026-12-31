// Node's events, net and tls, which a Worker has with nodejs_compat.
/// <reference types="node" />
import { once } from 'node:events'
import { connect as connectPlain } from 'node:net'
import { connect as connectSecure } from 'node:tls'
import type { SMTPSentMessageInfo, Transporter } from 'nodemailer'
import { z } from 'zod'
import { type EmailSender, EmailRefused } from '../email/sender.js'

// The only code that knows SMTP (docs/hosting.md, "Email"): any mail account, through Nodemailer.

const TIMEOUT_MS = 10 * 1000
/** The port whose connections are secure from the start; on others the server is asked to secure it. */
const SECURE_PORT = 465

/** An account on a mail server. */
export function smtp({
	server,
	port,
	userName,
	password,
}: {
	server: string
	port: number
	userName: string
	password: string
}): EmailSender {
	// Loaded when it's first used: few requests send email.
	const transport = async () =>
		(await import('nodemailer')).createTransport({
			host: server,
			port,
			secure: port === SECURE_PORT,
			// Never the password, or an email, over a connection anyone can read.
			requireTLS: true,
			auth: { user: userName, pass: password },
			// Without it, a server that doesn't offer signing in is taken as signed in to.
			forceAuth: true,
			socketTimeout: TIMEOUT_MS,
			getSocket: (_, done) =>
				void connectByName(server, port).then((opened) => done(null, opened), done),
		})
	const refusedInWords = async (
		work: (mail: Transporter<SMTPSentMessageInfo>) => Promise<unknown>,
	) => {
		try {
			await work(await transport())
		} catch (error) {
			const words = inWordsOf(error, `${server} on port ${port}`)
			// A fault of ours, not the account's.
			if (words === null) throw error
			throw new EmailRefused(words, { cause: error })
		}
	}
	return {
		check: () => refusedInWords((mail) => mail.verify()),
		send: (message) => refusedInWords((mail) => mail.sendMail(message)),
	}
}

// Nodemailer finds a server's number and connects to that, which a Worker's secure connections
// refuse (measured in T-342), so it's given a connection opened by name. Its time limits start once it
// has one, so opening it has its own.
async function connectByName(host: string, port: number) {
	const secured = port === SECURE_PORT
	const connection = secured
		? connectSecure({ host, port, servername: host })
		: connectPlain({ host, port })
	try {
		await once(connection, secured ? 'secureConnect' : 'connect', {
			signal: AbortSignal.timeout(TIMEOUT_MS),
		})
	} catch (cause) {
		connection.destroy()
		throw new NotConnected('No connection', { cause })
	}
	return { connection, secured }
}

class NotConnected extends Error {
	readonly code = 'ESOCKET'
}

const given = z.object({ code: z.string(), response: z.string().optional() })

// Why an email wasn't sent, from Nodemailer's codes for it (its errors.ts) and the server's own words.
function inWordsOf(error: unknown, at: string): string | null {
	const refusal = given.safeParse(error).data
	if (!refusal) return null
	const { code, response } = refusal
	const answer = response ? `: ${response}` : '.'
	switch (code) {
		case 'EAUTH':
			return `The mail account refused the user name or password${answer}`
		case 'EENVELOPE':
			return `The mail account refused who it's from or to${answer}`
		case 'EMESSAGE':
			return `The mail account refused the email${answer}`
		default:
			return response
				? `${at} refused${answer}`
				: `Couldn't make a secure connection to ${at}.`
	}
}
