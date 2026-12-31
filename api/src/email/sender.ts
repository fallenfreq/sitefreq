// The least a way of sending email gives (docs/hosting.md, "Email"). Its code is in providers/, named
// only in index.ts.

export interface EmailMessage {
	from: { name: string; address: string }
	to: string[]
	subject: string
	/** Plain text. */
	text: string
}

export interface EmailSender {
	/** Signs in without sending anything. */
	check: () => Promise<void>
	send: (message: EmailMessage) => Promise<void>
}

/** An email couldn't be sent for a reason an admin can put right: the message says it in words. */
export class EmailRefused extends Error {
	override name = 'EmailRefused'
}
