import { PICTURE_TYPES } from '@sitefreq/shared/uploads'
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { sitePages } from './page.js'

// The pictures people uploaded. Each one's file is in the site's picture storage, under its id.
export const sitePictures = sqliteTable('site_pictures', {
	pictureId: text('picture_id', { length: 36 }).primaryKey(),
	// The file's name, for a person to know it by.
	name: text('name', { length: 256 }).notNull(),
	// Offered each time it's put on a page; a page keeps its own.
	description: text('description', { length: 1000 }).notNull().default(''),
	contentType: text('content_type', { enum: PICTURE_TYPES }).notNull(),
	bytes: integer('bytes').notNull(),
	width: integer('width').notNull(),
	height: integer('height').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.$defaultFn(() => new Date()),
})

export type SitePicture = typeof sitePictures.$inferSelect

// The pages using each picture, written with each page's content. A picture in use can't be deleted:
// the database refuses.
export const sitePagePictures = sqliteTable(
	'site_page_pictures',
	{
		pageId: integer('page_id')
			.notNull()
			.references(() => sitePages.pageId, { onDelete: 'cascade' }),
		pictureId: text('picture_id', { length: 36 })
			.notNull()
			.references(() => sitePictures.pictureId, { onDelete: 'restrict' }),
	},
	(t) => [
		primaryKey({ columns: [t.pageId, t.pictureId] }),
		index('page_pictures_picture_id_idx').on(t.pictureId),
	],
)
