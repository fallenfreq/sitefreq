import { sql } from 'drizzle-orm'
import {
	type AnySQLiteColumn,
	index,
	integer,
	sqliteTable,
	text,
	uniqueIndex,
} from 'drizzle-orm/sqlite-core'

export const sitePages = sqliteTable(
	'site_pages',
	{
		pageId: integer('page_id').primaryKey({ autoIncrement: true }),
		slug: text('slug', { length: 256 }).notNull(),
		name: text('name', { length: 256 }).notNull().default(''),
		imageUrl: text('image_url'),
		published: integer('published', { mode: 'boolean' }).notNull().default(false),
		contentJson: text('content_json')
			.notNull()
			.default('{"type":"doc","content":[{"type":"paragraph"}]}'),
		createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
		updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
		// Its content's version, which only goes up, and the editor that saved it last (a key each
		// editor makes as it opens a page): what a save is taken by (the pages router's `save`).
		version: integer('version').notNull().default(1),
		savedFrom: text('saved_from', { length: 36 }),
		// Whether it's a page frame (T-300): its content holds the block that marks where a page goes.
		// Written with each save, from the content (domain/pageFrames.ts), so a list needn't read it.
		isFrame: integer('is_frame', { mode: 'boolean' }).notNull().default(false),
		// The frame it's shown in; none is the default. A frame has none.
		frameId: integer('frame_id').references((): AnySQLiteColumn => sitePages.pageId, {
			onDelete: 'restrict',
		}),
		// The frame for everything that chooses none: every site starts with one (…_main_frame).
		isDefaultFrame: integer('is_default_frame', { mode: 'boolean' }).notNull().default(false),
		// The paths of the saved data in its words and links (T-316), a JSON list: written with each save,
		// from the content (domain/siteData/pageUses.ts), as `is_frame` is.
		dataPaths: text('data_paths').notNull().default('[]'),
	},
	(t) => [
		uniqueIndex('site_pages_slug_unique').on(t.slug),
		uniqueIndex('site_pages_saved_from_unique').on(t.savedFrom),
		index('site_pages_frame_id_idx').on(t.frameId),
		uniqueIndex('site_pages_default_frame_unique')
			.on(t.isDefaultFrame)
			.where(sql`${t.isDefaultFrame} = 1`),
	],
)

export type SitePage = typeof sitePages.$inferSelect
export type NewSitePage = typeof sitePages.$inferInsert
