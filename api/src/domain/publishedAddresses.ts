// What a site has published, for its sitemap (T-279): its pages, newest change first, and its
// collections.
import { desc, eq } from 'drizzle-orm'
import type { Db } from '../db.js'
import { sitePages } from '../schemas/page.js'
import { siteTags } from '../schemas/tag.js'

/** The published pages' slugs and when each last changed, and the published collections' slugs. */
export async function publishedAddresses(db: Db) {
	const [pages, collections] = await db.batch([
		db
			.select({ slug: sitePages.slug, updatedAt: sitePages.updatedAt })
			.from(sitePages)
			.where(eq(sitePages.published, true))
			.orderBy(desc(sitePages.updatedAt)),
		db.select({ slug: siteTags.slug }).from(siteTags).where(eq(siteTags.published, true)),
	])
	return { pages, collections }
}
