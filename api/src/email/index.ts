import type { Db } from '../db.js'
import { smtp } from '../providers/smtp.js'
import { type EmailKind, peopleFor } from './people.js'
import type { EmailMessage, EmailSender } from './sender.js'
import { type MailAccount, readEmailSettings, savedPassword } from './settings.js'

// The site's email, put together from its settings. The one place that names a provider
// (docs/hosting.md, "Email").

export const senderFor = (account: MailAccount): EmailSender => smtp(account)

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
	const { fromName: name, fromAddress: address, mailAccount } = settings
	const password = await savedPassword(db, env, mailAccount)
	await senderFor({ ...mailAccount, password }).send({
		from: { name, address },
		to,
		subject,
		text,
	})
	return to
}

export { emailKinds, peopleFor, savePeople, type EmailKind } from './people.js'
export { EmailRefused } from './sender.js'
export {
	changeEmailSettings,
	changeMailAccount,
	readEmailSettings,
	savedPassword,
	turnOnWith,
} from './settings.js'
