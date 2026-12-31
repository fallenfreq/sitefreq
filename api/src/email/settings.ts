import { eq } from 'drizzle-orm'
import { siteSealer } from '../auth/siteSealer.js'
import type { Db } from '../db.js'
import { NotFoundError } from '../domain/errors.js'
import { emailMailAccount, emailSettings } from '../schemas/email.js'
import { EmailRefused } from './sender.js'

// The site's email settings, each in its one row.

const ROW = 1

export interface MailAccount {
	server: string
	port: number
	userName: string
	password: string
}
export type EmailFrom = Pick<typeof emailSettings.$inferSelect, 'fromName' | 'fromAddress'>

const passwords = (env: unknown) => siteSealer('email password', env)
type AccountNamed = Pick<MailAccount, 'server' | 'userName'>
// A sealed password opens only for the server and user name it was typed for, so it's never sent to
// another.
const placeOf = ({ server, userName }: AccountNamed) => [server, userName].join('\n')

/** The settings as an admin sees them, the password left out; null until email is set up. */
export async function readEmailSettings(db: Db) {
	const row = await db
		.select({
			isOn: emailSettings.isOn,
			fromName: emailSettings.fromName,
			fromAddress: emailSettings.fromAddress,
			server: emailMailAccount.server,
			port: emailMailAccount.port,
			userName: emailMailAccount.userName,
		})
		.from(emailSettings)
		.innerJoin(emailMailAccount, eq(emailMailAccount.id, emailSettings.id))
		.get()
	if (!row) return null
	const { server, port, userName, ...settings } = row
	return { ...settings, mailAccount: { server, port, userName } }
}

/** The saved password, for the account it was typed for and no other. */
export async function savedPassword(db: Db, env: unknown, account: AccountNamed): Promise<string> {
	const row = await db
		.select({ password: emailMailAccount.password })
		.from(emailMailAccount)
		.get()
	if (!row) throw notSetUp()
	const sealer = await passwords(env)
	return sealer.open(row.password, placeOf(account)).catch((cause: unknown) => {
		// It's for another account, or the site's secret was changed since.
		throw new EmailRefused(
			"Type the password again: the saved one is for another server or user name, or can't be read any more.",
			{
				cause,
			},
		)
	})
}

async function sealedAccount(env: unknown, account: MailAccount) {
	const password = await (await passwords(env)).seal(account.password, placeOf(account))
	return { ...account, password }
}

/** Saves the mail account and who email is from, and turns email on. */
export async function turnOnWith(
	db: Db,
	env: unknown,
	account: MailAccount,
	from: EmailFrom,
): Promise<void> {
	const settings = { ...from, isOn: true }
	const sealed = await sealedAccount(env, account)
	await db.batch([
		db
			.insert(emailSettings)
			.values({ id: ROW, ...settings })
			.onConflictDoUpdate({ target: emailSettings.id, set: settings }),
		db
			.insert(emailMailAccount)
			.values({ id: ROW, ...sealed })
			.onConflictDoUpdate({ target: emailMailAccount.id, set: sealed }),
	])
}

export async function changeMailAccount(db: Db, env: unknown, account: MailAccount): Promise<void> {
	const changed = await db
		.update(emailMailAccount)
		.set(await sealedAccount(env, account))
		.returning({ id: emailMailAccount.id })
	if (!changed.length) throw notSetUp()
}

export async function changeEmailSettings(
	db: Db,
	change: { isOn: boolean } | EmailFrom,
): Promise<void> {
	const changed = await db.update(emailSettings).set(change).returning({ id: emailSettings.id })
	if (!changed.length) throw notSetUp()
}

const notSetUp = () => new NotFoundError("Email isn't set up yet")
