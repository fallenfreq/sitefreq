import { and, eq, lt, or, type SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'

/** What a save says besides what it saves (the client's `saving/saveOver.ts`): the version it was made
 * from, the one it makes, and the key of the page that sends it. */
export interface SaveOrder {
	version: number
	newVersion: number
	savedFrom: string
}

/** An input's check of a save's order (zod's `refine`). */
export const makesNewer: [
	check: (save: Pick<SaveOrder, 'version' | 'newVersion'>) => boolean,
	refusal: { error: string; path: string[] },
] = [
	({ version, newVersion }) => newVersion > version,
	{ error: 'Must be above the version the save was made from', path: ['newVersion'] },
]

/**
 * Whether a row takes a save, for the write's own `where`, so nothing can save in between. Taken if
 * the row is still at the version the save was made from (nobody saved since), or if this page saved
 * it last and the row is below the version this save makes: every version since is this page's own
 * (saves whose answer was lost), and this one is newer. The version alone would refuse a save sent
 * again after a lost answer, as its first try moved the row on; the key alone can't tell whether
 * someone else saved since. A page's own older save arriving late is refused, as it makes a lower
 * version than the row has.
 */
export const takesSave = (
	row: { version: SQLiteColumn; savedFrom: SQLiteColumn },
	{ version, newVersion, savedFrom }: SaveOrder,
): SQL => {
	const taken = or(
		eq(row.version, version),
		and(eq(row.savedFrom, savedFrom), lt(row.version, newVersion)),
	)
	// Drizzle's type allows for a list of none.
	if (!taken) throw new Error('A save is taken by two conditions')
	return taken
}
