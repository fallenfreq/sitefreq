import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// Sign-in's settings as the site set them up itself (docs/auth.md, "Settings"). No row until someone
// first presses Sign in on a site whose host names none; then one.
export const signInSettings = sqliteTable(
	'sign_in_settings',
	{
		id: integer('id').primaryKey(),
		// The provider's settings and setup's progress, as one sealed value (auth/sealing.ts); none
		// until setup has something to keep.
		settings: text('settings'),
		// One request sets sign-in up at a time: the one holding the lease until it runs out.
		setupLease: text('setup_lease'),
		setupLeaseUntil: integer('setup_lease_until', { mode: 'timestamp' }),
	},
	(table) => [check('sign_in_settings_one_row', sql`${table.id} = 1`)],
)
