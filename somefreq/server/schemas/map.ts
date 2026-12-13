// Somefreq's map: its markers, the tags people give them, and which marker has which tag. Each
// name carries Somefreq's, so a platform update can never clash with it (docs/sites.md, "Its
// tables"), and no table links into the platform's.
import {
	index,
	integer,
	primaryKey,
	real,
	sqliteTable,
	text,
	uniqueIndex,
} from 'drizzle-orm/sqlite-core'

export const mapMarkers = sqliteTable('somefreq_map_markers', {
	mapMarkersId: integer('map_markers_id').primaryKey(),
	title: text('title', { length: 256 }).notNull(),
	lat: real('lat').notNull(),
	lng: real('lng').notNull(),
})

export const tags = sqliteTable(
	'somefreq_tags',
	{
		tagId: integer('tag_id').primaryKey(),
		name: text('name', { length: 128 }).notNull(),
	},
	(t) => [uniqueIndex('somefreq_tags_name_unique').on(t.name)],
)

export const markerTags = sqliteTable(
	'somefreq_marker_tags',
	{
		markerId: integer('marker_id')
			.notNull()
			.references(() => mapMarkers.mapMarkersId, { onDelete: 'cascade' }),
		tagId: integer('tag_id')
			.notNull()
			.references(() => tags.tagId, { onDelete: 'cascade' }),
	},
	(t) => [
		primaryKey({ columns: [t.markerId, t.tagId] }),
		index('somefreq_marker_tags_tag_id_idx').on(t.tagId),
	],
)
