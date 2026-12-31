import { sql } from 'drizzle-orm'
import { check, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// The site's email (docs/hosting.md, "Email"). No row until an admin sets it up; then one in each of
// the first two.

/** Whether the site sends email, and who it's from. */
export const emailSettings = sqliteTable(
	'email_settings',
	{
		id: integer('id').primaryKey(),
		isOn: integer('is_on', { mode: 'boolean' }).notNull(),
		fromName: text('from_name', { length: 100 }).notNull(),
		fromAddress: text('from_address', { length: 254 }).notNull(),
	},
	(table) => [check('email_settings_one_row', sql`${table.id} = 1`)],
)

/** The mail account it's sent through. The password is sealed (auth/sealing.ts). */
export const emailMailAccount = sqliteTable(
	'email_mail_account',
	{
		id: integer('id').primaryKey(),
		server: text('server', { length: 253 }).notNull(),
		port: integer('port').notNull(),
		userName: text('user_name', { length: 254 }).notNull(),
		password: text('password').notNull(),
	},
	(table) => [check('email_mail_account_one_row', sql`${table.id} = 1`)],
)

/** Who gets the emails about the site itself: a row for each kind (email/people.ts) and address. */
export const emailPeople = sqliteTable(
	'email_people',
	{
		kind: text('kind', { length: 32 }).notNull(),
		address: text('address', { length: 254 }).notNull(),
	},
	(table) => [primaryKey({ columns: [table.kind, table.address] })],
)
