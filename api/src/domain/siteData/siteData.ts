// Reading and saving the site's saved data (T-304).
import canonicalize from 'canonicalize'
import type { Db } from '../../db.js'
import { siteData } from '../../schemas/siteData.js'
import { hexDigest } from '../digest.js'
import { ConflictError, ValidationError } from '../errors.js'
import { type SaveOrder, takesSave } from '../saveOrder.js'
import {
	type Entry,
	type SiteData,
	siteDataEntries,
	siteDataEntryId,
	type SiteDataEntryId,
	takenBy,
} from './entries.js'

type StoredRow = Pick<typeof siteData.$inferSelect, 'entryId' | 'value'>

// An entry's value from the rows, checked as it was when it was saved: read, it has its type.
function valueIn<Value>(
	rows: readonly StoredRow[],
	id: SiteDataEntryId,
	{ takes, startsAs }: Entry<Value>,
): Value {
	const row = rows.find(({ entryId }) => entryId === id)
	return row ? takes.parse(JSON.parse(row.value)) : startsAs
}

const valuesIn = (rows: readonly StoredRow[]): SiteData => ({
	siteTitle: valueIn(rows, 'siteTitle', siteDataEntries.siteTitle),
	mainMenu: valueIn(rows, 'mainMenu', siteDataEntries.mainMenu),
})

/** Every entry's value. */
export const readSiteData = async (db: Db): Promise<SiteData> =>
	valuesIn(await db.select({ entryId: siteData.entryId, value: siteData.value }).from(siteData))

/** An entry as the Data page edits it. */
export interface EditedEntry {
	id: SiteDataEntryId
	label: string
	help: string
	editedAs: 'text' | 'json'
	/** A line of text, or the JSON as it's written. */
	text: string
	/** What a save is made from: 0 with none saved yet. */
	version: number
}

const written = (value: unknown, editedAs: EditedEntry['editedAs']) =>
	editedAs === 'text' && typeof value === 'string' ? value : JSON.stringify(value, null, 2)

/** Every entry, to edit. */
export async function listEntries(db: Db): Promise<EditedEntry[]> {
	const rows = await db.select().from(siteData)
	return siteDataEntryId.options.map((id) => {
		const { label, help, editedAs, startsAs } = siteDataEntries[id]
		const row = rows.find(({ entryId }) => entryId === id)
		return {
			id,
			label,
			help,
			editedAs,
			text: row ? written(JSON.parse(row.value), editedAs) : written(startsAs, editedAs),
			version: row?.version ?? 0,
		}
	})
}

/** Saves an entry's value, if it takes it and nobody else has saved it since `order.version`. */
export async function saveEntry(
	db: Db,
	id: SiteDataEntryId,
	value: unknown,
	order: SaveOrder,
): Promise<Pick<EditedEntry, 'text' | 'version'>> {
	const { editedAs } = siteDataEntries[id]
	const taken = takenBy(id, value)
	if ('refusals' in taken)
		throw new ValidationError(taken.refusals.map(({ message }) => message).join('\n'))
	const row = {
		value: JSON.stringify(taken.value),
		version: order.newVersion,
		savedFrom: order.savedFrom,
	}
	const [saved] = await db
		.insert(siteData)
		.values({ entryId: id, ...row })
		.onConflictDoUpdate({
			target: siteData.entryId,
			set: row,
			setWhere: takesSave(siteData, order),
		})
		.returning({ version: siteData.version })
	if (!saved) throw new ConflictError('This was saved somewhere else after you opened it')
	return { text: written(taken.value, editedAs), version: saved.version }
}

/** What tells one set of values from another, for what's drawn from them (schemas/drawing.ts). */
export function siteDataFingerprint(values: SiteData): Promise<string> {
	const text = canonicalize(values)
	if (text === undefined) throw new Error('Site data is always JSON')
	return hexDigest('SHA-256', text)
}
