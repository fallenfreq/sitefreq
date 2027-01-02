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

/** `tables` in an order their rows can be inserted in: each after those of them it points at. */
export function inInsertOrder(tables: SQLiteTable[]): SQLiteTable[] {
	const ordered: SQLiteTable[] = []
	const place = (table: SQLiteTable) => {
		if (ordered.includes(table)) return
		for (const key of getTableConfig(table).foreignKeys) {
			const target = key.reference().foreignTable
			if (target !== table && tables.includes(target)) place(target)
		}
		ordered.push(table)
	}
	for (const table of tables) place(table)
	return ordered
}
