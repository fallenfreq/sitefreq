import type { KeyProblem } from '../hosting/index.js'
import type { SENT_WITH } from '../schemas/email.js'

// The least a way of sending email gives (docs/hosting.md, "Email"), in two parts: sending, and the
// Email page's jobs. Each way's code is in providers/, named only in index.ts.

export interface EmailMessage {
	from: { name: string; address: string }
	to: string[]
	subject: string
	/** Plain text. */
	text: string
}

/** A way of sending email. */
export type SentWith = (typeof SENT_WITH)[number]

export interface MailAccount {
	server: string
	port: number
	userName: string
	password: string
}

/** A way, with what it sends with: a mail account has its password, typed or saved. */
export type EmailWay =
	{ sentWith: 'mailAccount'; account: MailAccount } | { sentWith: 'cloudflare' }

/** Sends. Made from the way and the site's settings alone, so sending never needs the host's key. */
export interface EmailSender {
	/** Says whether it can send, without sending anything: a mail account signs in. */
	check: () => Promise<void>
	send: (message: EmailMessage) => Promise<void>
}

/** Whether a way is ready to send, or what to do first: in the way's words, with where at its host
 * if anywhere, or why the site's key to its host can't be used for the way's jobs. */
export type EmailState =
	| { ready: true }
	| { ready: false; words: string; hostLink: { words: string; address: string } | null }
	| { ready: false; keyProblem: KeyProblem }

/** Who still waits before they can be sent to, and what the page says of them. */
export interface EmailWaiting {
	addresses: string[]
	words: string
}

/** The Email page's jobs for a way, which may use the site's connection to its host. One that needs
 * the key throws `HostKeyUnusable` when it can't be used. */
export interface EmailSetup {
	/** The From address's own step before it's saved. Throws `EmailRefused` when it can't be. */
	prepare: (fromAddress: string) => Promise<void>
	state: (fromAddress: string) => Promise<EmailState>
	/** Lets these addresses be sent to. Throws `EmailRefused` when it can't. */
	allow: (addresses: string[]) => Promise<void>
	/** Which of these still wait for their owner before they can be sent to; null for none. */
	waiting: (addresses: string[]) => Promise<EmailWaiting | null>
}

/** An email couldn't be sent for a reason an admin can put right: the message says it in words. */
export class EmailRefused extends Error {
	override name = 'EmailRefused'
}
