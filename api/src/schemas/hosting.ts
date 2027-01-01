import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// The key to the site's host an admin pasted (docs/hosting.md, "The site's key to its host"). No row
// until one is saved; then one.
export const hostingKey = sqliteTable(
	'hosting_key',
	{
		id: integer('id').primaryKey(),
		// The key and what the host said of it (its account), as one sealed value (auth/sealing.ts).
		sealed: text('sealed').notNull(),
	},
	(table) => [check('hosting_key_one_row', sql`${table.id} = 1`)],
)
