import { emailBinding } from '../config/envs.js'
import type { Db } from '../db.js'
import {
	cloudflareSender,
	cloudflareSetup,
	type SiteHosting,
} from '../providers/cloudflareEmail.js'
import { smtp } from '../providers/smtp.js'
import { type EmailKind, peopleFor } from './people.js'
import {
	type EmailMessage,
	EmailRefused,
	type EmailSender,
	type EmailSetup,
	type EmailWay,
	type MailAccount,
	type SentWith,
} from './sender.js'
import { readEmailSettings, savedPassword } from './settings.js'

type EmailSettings = Awaited<ReturnType<typeof readEmailSettings>>

// The site's email, put together from its settings. The one place that names a provider
// (docs/hosting.md, "Email").

export const senderFor = (way: EmailWay, env: unknown): EmailSender =>
	way.sentWith === 'mailAccount' ? smtp(way.account) : cloudflareSender(emailBinding(env))

// A mail account has nothing to do but sign in, which its sender does.
const mailAccountSetup: EmailSetup = {
	prepare: () => Promise.resolve(),
	state: () => Promise.resolve({ ready: true }),
	allow: () => Promise.resolve(),
	waiting: () => Promise.resolve([]),
}

/** The Email page's jobs for a way. Only a way that uses the site's key asks `hosting` for it. */
export const setupFor = (sentWith: SentWith, env: unknown, hosting: SiteHosting): EmailSetup =>
	sentWith === 'mailAccount'
		? mailAccountSetup
		: cloudflareSetup(emailBinding(env) !== undefined, hosting)

/** The ways this site can send with: a mail account always, the host's own email when the site's
 * config has it. */
export const emailWays = (env: unknown): SentWith[] =>
	emailBinding(env) ? ['cloudflare', 'mailAccount'] : ['mailAccount']

/** A way as the Email page sends it: a mail account with no password keeps the one saved. */
export async function wayOf(
	db: Db,
	env: unknown,
	sent:
		| ({ sentWith: 'mailAccount' } & Omit<MailAccount, 'password'> & {
					password: string | null
				})
		| { sentWith: 'cloudflare' },
): Promise<EmailWay> {
	if (sent.sentWith !== 'mailAccount') return { sentWith: sent.sentWith }
	const { sentWith, ...account } = sent
	return {
		sentWith,
		account: {
			...account,
			password: account.password ?? (await savedPassword(db, env, account)),
		},
	}
}

/**
 * Emails the people who get this kind. Answers who it was sent to: nobody when email is off or isn't
 * set up. Throws `EmailRefused` when it couldn't be sent.
 */
export async function emailPeopleFor(
	db: Db,
	env: unknown,
	kind: EmailKind,
	{ subject, text }: Pick<EmailMessage, 'subject' | 'text'>,
): Promise<string[]> {
	const settings = await readEmailSettings(db)
	if (!settings?.isOn) return []
	const to = await peopleFor(db, kind)
	if (!to.length) return []
	const { fromName: name, fromAddress: address } = settings
	await senderFor(await savedWay(db, env, settings), env).send({
		from: { name, address },
		to,
		subject,
		text,
	})
	return to
}

/** The way saved, with the saved password. */
export async function savedWay(
	db: Db,
	env: unknown,
	{ sentWith, mailAccount }: Pick<NonNullable<EmailSettings>, 'sentWith' | 'mailAccount'>,
): Promise<EmailWay> {
	if (sentWith === 'cloudflare') return { sentWith }
	// Saved with the way (settings.ts), so only a row taken away by hand is missing.
	if (!mailAccount) throw new EmailRefused("Type the mail account's password.")
	return wayOf(db, env, { sentWith, ...mailAccount, password: null })
}

export { emailKinds, peopleFor, savePeople, type EmailKind } from './people.js'
export { EmailRefused } from './sender.js'
export {
	changeEmailSettings,
	changeWay,
	notSetUp,
	readEmailSettings,
	turnOnWith,
} from './settings.js'
