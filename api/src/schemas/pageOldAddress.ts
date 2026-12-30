import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { sitePages } from './page.js'

// A page's old addresses (T-309): each slug a page had before its slug changed, which moves for good
// to where the page is now. A page given a slug takes it from here (domain/pageOldAddresses.ts), and
// a deleted page's go with it.
export const sitePageOldAddresses = sqliteTable(
	'site_page_old_addresses',
	{
		// As `site_pages.slug` holds it.
		slug: text('slug', { length: 256 }).primaryKey(),
		pageId: integer('page_id')
			.notNull()
			.references(() => sitePages.pageId, { onDelete: 'cascade' }),
	},
	(t) => [index('site_page_old_addresses_page_id_idx').on(t.pageId)],
)

export type SitePageOldAddress = typeof sitePageOldAddresses.$inferSelect
