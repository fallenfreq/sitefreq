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

/** Whether a way is ready to send, or what to do first, in words, with where to do it. */
export type EmailState =
	| { ready: true }
	| {
			ready: false
			words: string
			link:
				| { to: 'hostingPage'; words: string }
				| { to: 'host'; words: string; address: string }
				| null
	  }

/** The Email page's jobs for a way, which may use the site's connection to its host. */
export interface EmailSetup {
	/** The From address's own step before it's saved. Throws `EmailRefused` when it can't be. */
	prepare: (fromAddress: string) => Promise<void>
	state: (fromAddress: string) => Promise<EmailState>
	/** Lets these addresses be sent to. Throws `EmailRefused` when it can't. */
	allow: (addresses: string[]) => Promise<void>
	/** Which of these still wait for their owner before they can be sent to. */
	waiting: (addresses: string[]) => Promise<string[]>
}

/** An email couldn't be sent for a reason an admin can put right: the message says it in words. */
export class EmailRefused extends Error {
	override name = 'EmailRefused'
}
