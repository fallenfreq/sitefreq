import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// The design record: one row, which every design save updates first, so a trigger can refuse a
// save made from an out-of-date design (its migration, `…_site_design_saves_in_order`). The
// migration that makes the table inserts the row.
export const siteDesign = sqliteTable(
	'site_design',
	{
		id: integer('id').primaryKey(),
		// The design's version, which every design save raises, and the editor tab that saved last
		// (none for a command), as a page's are.
		version: integer('version').notNull().default(1),
		savedFrom: text('saved_from', { length: 36 }),
		// The version the last save was made from, for the trigger to compare.
		madeFromVersion: integer('made_from_version').notNull().default(0),
		// The stamp of the code that built the stored stylesheet, none when no release's code built
		// it (the seed command's), and the stylesheet's hash (its ETag). Whether one is stored is
		// whether it has pieces.
		stylesheetStamp: text('stylesheet_stamp'),
		stylesheetHash: text('stylesheet_hash'),
		// The enabled themes' tokens the stylesheet makes classes from, as JSON, stored with it
		// (T-201's "What's stored with the stylesheet"); none while no stylesheet is stored.
		enabledTokens: text('enabled_tokens'),
		// What the stylesheet says about themes (publishedThemes.ts), as JSON, stored with it; none
		// while it isn't known: no stylesheet is stored, or a release from before it stored one, until
		// this release's rebuild.
		publishedThemes: text('published_themes'),
		// What its build warned about, as JSON, stored with it and shown on every admin visit (T-206);
		// none while no stylesheet is stored.
		stylesheetWarnings: text('stylesheet_warnings'),
		// Why the build for a release stopped, as JSON (its stamp, the design's version, why), so it
		// isn't tried again until the design or the release changes (T-206); none when none stopped.
		buildStop: text('build_stop'),
	},
	(table) => [check('site_design_one_row', sql`${table.id} = 1`)],
)

// The stored stylesheet, in order. Each piece is at most MAX_PIECE_BYTES, as D1 refuses a statement
// over 100 KB and the commands put each value in the statement's text.
export const MAX_PIECE_BYTES = 50_000

export const stylesheetPieces = sqliteTable(
	'stylesheet_pieces',
	{
		position: integer('position').primaryKey(),
		css: text('css').notNull(),
	},
	(table) => [
		check(
			'stylesheet_pieces_size',
			sql`length(CAST(${table.css} AS BLOB)) <= ${sql.raw(String(MAX_PIECE_BYTES))}`,
		),
	],
)
