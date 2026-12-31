// The theme tables, from the schema (src/schemas/theme.ts): for the site commands and the names
// copy's test.
import { is } from 'drizzle-orm'
import { getTableConfig, SQLiteTable } from 'drizzle-orm/sqlite-core'
import * as schema from '../schemas/theme.js'

/** Every table of the theme schema. */
export const themeTables = (): SQLiteTable[] =>
	Object.values(schema).filter((value) => is(value, SQLiteTable))

/**
 * The database's copy of the spec's names (T-206), which only migrations write: of `tables`, those
 * a theme's rows point at by a name.
 */
export const nameCopyTables = (tables: SQLiteTable[]) =>
	new Set(
		tables
			.flatMap((table) => getTableConfig(table).foreignKeys)
			.map((key) => key.reference())
			.filter(
				({ foreignColumns }) =>
					foreignColumns.length === 1 && foreignColumns[0]?.name === 'name',
			)
			.map(({ foreignTable }) => foreignTable),
	)

/** The tables holding the site's themes: all of the theme schema but the names copy. */
export function siteThemeTables(): SQLiteTable[] {
	const tables = themeTables()
	const names = nameCopyTables(tables)
	return tables.filter((table) => !names.has(table))
}
