// The test site's notes: its own table, the example of one a site adds. Its name carries the
// site's, so a platform update can never clash with it (docs/sites.md, "Its tables").
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const notes = sqliteTable('test_site_notes', {
	noteId: integer('note_id').primaryKey(),
	text: text('text').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
})
