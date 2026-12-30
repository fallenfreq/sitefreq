import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { sitePages } from './page.js'
import { siteTags } from './tag.js'

// Published pages and collections drawn ahead of time in an admin's browser, as a signed-out
// visitor sees them (T-279): each drawing cut into its frame, stored once for every drawing that
// has it, and its part, what lay between the frame's marks (drawingCut.ts), kept in the site's
// drawing storage (T-306, domain/drawingKeys.ts), which its row names. Each outcome, a drawing
// or why there's none, records what it was drawn from: the release that drew it, what the stylesheet
// says about themes (the text `site_design.published_themes` holds), the site's saved data, the page
// frame it's in (T-300) and the page's or collection's own inputs. It counts only while they're unchanged. A page or collection has one outcome at most.

// A drawn frame: what's drawn round a page's place, whichever page frame (a page, page.ts) it's of.
// What it's drawn from: the release, the themes and its HTML, hashed into its key, so a frame
// drawn the same by another release, or with other themes, is a row of its own.
export const siteFrames = sqliteTable('site_frames', {
	frameKey: text('frame_key', { length: 64 }).primaryKey(),
	html: text('html').notNull(),
})

// Why a page or collection has no drawing: content that can't be drawn, a read its route doesn't
// make (publicPageReads.ts), a part over the size a drawing may be, or what stored drawings never
// hold: metadata content, or an end that leaves something open. Each with the words an admin is
// told.
export const DRAWING_REFUSALS = [
	'cannot-draw',
	'unexpected-read',
	'too-large',
	'metadata-content',
	'open-at-end',
] as const

// What every outcome was drawn from besides its own inputs. Columns made for each table.
const drawnWith = () => ({
	releaseStamp: text('release_stamp').notNull(),
	publishedThemes: text('published_themes').notNull(),
	// The site's saved data, which the frame shows (its title, its menu), as its fingerprint
	// (siteDataFingerprint). None for a drawing from before it was kept, so never current.
	siteDataFingerprint: text('site_data_fingerprint', { length: 64 }).notNull().default(''),
	// The page frame it was drawn in (T-300), at its version then; neither for the platform's own, or
	// for none (a page that's a frame itself). Not a reference: a drawing says what was true.
	framePageId: integer('frame_page_id'),
	frameVersion: integer('frame_version'),
})

// Where a drawing's part is: its key in the drawing storage, written once (drawingKeys.ts).
const storedPart = () => ({ partKey: text('part_key').notNull() })

// What a page's drawing is drawn from: the columns its route's read returns that the page draws or
// is answered by (its content by its version), so the "not current" check reads no content.
const pageInputs = () => ({
	version: integer('version').notNull(),
	slug: text('slug', { length: 256 }).notNull(),
	name: text('name', { length: 256 }).notNull(),
	imageUrl: text('image_url'),
})

// A page's drawing: the home page's at `/`, any other at its own, `/<slug>`.
export const pageDrawings = sqliteTable(
	'page_drawings',
	{
		pageId: integer('page_id')
			.primaryKey()
			.references(() => sitePages.pageId, { onDelete: 'cascade' }),
		frameKey: text('frame_key', { length: 64 })
			.notNull()
			.references(() => siteFrames.frameKey),
		...storedPart(),
		...pageInputs(),
		...drawnWith(),
	},
	(table) => [index('page_drawings_frame_key_idx').on(table.frameKey)],
)

export const pageDrawingRefusals = sqliteTable('page_drawing_refusals', {
	pageId: integer('page_id')
		.primaryKey()
		.references(() => sitePages.pageId, { onDelete: 'cascade' }),
	reason: text('reason', { enum: DRAWING_REFUSALS }).notNull(),
	why: text('why').notNull(),
	...pageInputs(),
	...drawnWith(),
})

// A collection's drawing, at its address. What it's drawn from is the fingerprint of its route's
// reads (collectionFingerprint.ts), as its cards come from many pages.
export const collectionDrawings = sqliteTable(
	'collection_drawings',
	{
		tagId: integer('tag_id')
			.primaryKey()
			.references(() => siteTags.tagId, { onDelete: 'cascade' }),
		frameKey: text('frame_key', { length: 64 })
			.notNull()
			.references(() => siteFrames.frameKey),
		...storedPart(),
		fingerprint: text('fingerprint', { length: 64 }).notNull(),
		...drawnWith(),
	},
	(table) => [index('collection_drawings_frame_key_idx').on(table.frameKey)],
)

export const collectionDrawingRefusals = sqliteTable('collection_drawing_refusals', {
	tagId: integer('tag_id')
		.primaryKey()
		.references(() => siteTags.tagId, { onDelete: 'cascade' }),
	reason: text('reason', { enum: DRAWING_REFUSALS }).notNull(),
	why: text('why').notNull(),
	fingerprint: text('fingerprint', { length: 64 }).notNull(),
	...drawnWith(),
})
