import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// The site's saved data (T-304), an entry a row: what it is and what it takes is in code
// (domain/siteData/entries.ts), its value here as JSON. An entry with no row has the value it starts
// with. A save is taken by the version it was made from and the page it's from, as a page's is
// (domain/saveOrder.ts).
export const siteData = sqliteTable('site_data', {
	entryId: text('entry_id', { length: 64 }).primaryKey(),
	value: text('value').notNull(),
	version: integer('version').notNull(),
	savedFrom: text('saved_from', { length: 36 }).notNull(),
})
