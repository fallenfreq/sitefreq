import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// The site's saved data (T-304), an entry a row, its value as JSON. What one of the platform's is and
// takes is in code (domain/siteData/entries.ts), and with no row it has the value it starts with. One an
// admin added (T-316) has its type here, a JSON Schema. A save is taken by the version it was made from and the page it's from, as a page's is
// (domain/saveOrder.ts).
export const siteData = sqliteTable('site_data', {
	entryId: text('entry_id', { length: 64 }).primaryKey(),
	value: text('value').notNull(),
	// None for the platform's.
	type: text('type'),
	version: integer('version').notNull(),
	savedFrom: text('saved_from', { length: 36 }).notNull(),
})
