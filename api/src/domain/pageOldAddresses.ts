// A page's old addresses (T-309): a published page whose slug changes keeps the one it had, which
// moves for good to where the page is now, as WordPress keeps a post's. An old address names its
// page, not the next address, so a page renamed twice sends both straight to it. A page given a slug
// takes it from here, so it can't come back once that page goes; a slug made from a new page's name
// skips them (the pages router). An old address is read only while no page has it: a page at an
// address always wins, as a redirect elsewhere is only for an address nothing answers.
import { and, eq, ne, notExists } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import type { Db } from '../db.js'
import { HOME_SLUG } from '../routes/publicPageReads.js'
import { sitePages } from '../schemas/page.js'
import { sitePageOldAddresses } from '../schemas/pageOldAddress.js'

/** For a batch, before the page's slug is written: the slug the page has, if it's published and
 * changing, kept as its old address. Not the home page's, whose address is `/`. A draft's slugs were
 * never seen, so none are kept. */
export const keepOldAddress = (db: Db, pageId: number, newSlug: string) =>
	db
		.insert(sitePageOldAddresses)
		.select(
			db
				.select({ slug: sitePages.slug, pageId: sitePages.pageId })
				.from(sitePages)
				.where(
					and(
						eq(sitePages.pageId, pageId),
						eq(sitePages.published, true),
						ne(sitePages.slug, newSlug),
						ne(sitePages.slug, HOME_SLUG),
					),
				),
		)
		// The slug is this page's, even if another page's old address has it too: a new page can be
		// given a slug in the moment another page is renamed away from it.
		.onConflictDoUpdate({ target: sitePageOldAddresses.slug, set: { pageId } })

/** For a batch, after the page's slug is written: the slug it has, no longer an old address. */
export const freePageSlug = (db: Db, pageId: number) =>
	db
		.delete(sitePageOldAddresses)
		.where(
			eq(
				sitePageOldAddresses.slug,
				db
					.select({ slug: sitePages.slug })
					.from(sitePages)
					.where(eq(sitePages.pageId, pageId)),
			),
		)

const pageAtAddress = alias(sitePages, 'page_at_address')

/** The slug of the page an old address leads to: one that's published, while no page has the
 * address. None otherwise. */
export async function oldAddressTarget(db: Db, slug: string): Promise<string | null> {
	const row = await db
		.select({ slug: sitePages.slug })
		.from(sitePageOldAddresses)
		.innerJoin(sitePages, eq(sitePages.pageId, sitePageOldAddresses.pageId))
		.where(
			and(
				eq(sitePageOldAddresses.slug, slug),
				eq(sitePages.published, true),
				notExists(
					db
						.select({ slug: pageAtAddress.slug })
						.from(pageAtAddress)
						.where(eq(pageAtAddress.slug, slug)),
				),
			),
		)
		.get()
	return row?.slug ?? null
}
