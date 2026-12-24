// The theme tables, from the schema (src/schemas/theme.ts): for the seed command, the live check
// and the names copy's test. Read from dist, so the caller makes the API's output first.
import { is } from 'drizzle-orm'
import { getTableConfig, SQLiteTable } from 'drizzle-orm/sqlite-core'

/** Every table of the theme schema. */
export async function themeTables() {
	const schema = await import('../dist/schemas/theme.js')
	return Object.values(schema).filter((value) => is(value, SQLiteTable))
}

/**
 * The database's copy of the spec's names (T-206), which only migrations write: of `tables`, those
 * a theme's rows point at by a name.
 */
export const nameCopyTables = (tables) =>
	new Set(
		tables
			.flatMap((table) => getTableConfig(table).foreignKeys)
			.map((key) => key.reference())
			.filter(
				({ foreignColumns }) =>
					foreignColumns.length === 1 && foreignColumns[0].name === 'name',
			)
			.map(({ foreignTable }) => foreignTable),
	)
