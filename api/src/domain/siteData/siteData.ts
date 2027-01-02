// Reading and saving the site's saved data (T-304, T-316).
import type { DataValues } from '@sitefreq/shared/dataInText'
import { uploadsIn } from '@sitefreq/shared/uploads'
import { and, eq } from 'drizzle-orm'
import type { Db } from '../../db.js'
import { siteData } from '../../schemas/siteData.js'
import { hexDigest } from '../digest.js'
import { ConflictError, NotFoundError, ValidationError } from '../errors.js'
import { type SaveOrder, takesSave } from '../saveOrder.js'
import { isTextType, MAX_DATA_BYTES, valueRefusals } from './addedEntries.js'
import {
	type EditedAs,
	type Entry,
	type EntryRefusal,
	type SiteData,
	siteDataEntries,
	siteDataEntryId,
	type SiteDataEntryId,
	takenBy,
} from './entries.js'
import { refuseGaps } from './pageUses.js'

type StoredRow = typeof siteData.$inferSelect

const isPlatforms = (id: string): id is SiteDataEntryId => siteDataEntryId.safeParse(id).success

// An entry's value from the rows, checked as it was when it was saved: read, it has its type.
function valueIn<Value>(
	rows: readonly StoredRow[],
	id: SiteDataEntryId,
	{ takes, startsAs }: Entry<Value>,
): Value {
	const row = rows.find(({ entryId }) => entryId === id)
	return row ? takes.parse(JSON.parse(row.value)) : startsAs
}

/** Every entry's value, as the server reads and sends them. */
export interface AllSiteData {
	/** The platform's, which code reads by name. */
	platforms: SiteData
	/** All of them, by name, as JSON text: an added entry's is as it's stored, never encoded again. */
	json: string
}

function allIn(rows: readonly StoredRow[]): AllSiteData {
	const platforms: SiteData = {
		siteTitle: valueIn(rows, 'siteTitle', siteDataEntries.siteTitle),
		mainMenu: valueIn(rows, 'mainMenu', siteDataEntries.mainMenu),
		siteLogo: valueIn(rows, 'siteLogo', siteDataEntries.siteLogo),
	}
	const added = rows
		.filter(({ entryId }) => !isPlatforms(entryId))
		.map(({ entryId, value }) => `,${JSON.stringify(entryId)}:${value}`)
	return { platforms, json: `${JSON.stringify(platforms).slice(0, -1)}${added.join('')}}` }
}

const readRows = (db: Db) => db.select().from(siteData).orderBy(siteData.entryId)

/** Every entry's value. */
export const readSiteData = async (db: Db): Promise<AllSiteData> => allIn(await readRows(db))

/** What tells one set of values from another, for what's drawn from them (schemas/drawing.ts). */
export const siteDataFingerprint = ({ json }: AllSiteData): Promise<string> =>
	hexDigest('SHA-256', json)

/** An entry as the Data page edits it. */
export interface EditedEntry {
	id: string
	/** Its name there: the platform's own words, or the name it was added with. */
	label: string
	/** What it's for and how it's written; none for one an admin added. */
	help: string | null
	/** Its type as it's written, for one an admin added; the platform's are in code. */
	type: string | null
	editedAs: EditedAs
	/** A line of text, the JSON as it's written, or a picture's address ('' for none). */
	text: string
	/** What a save is made from: 0 with none saved yet. */
	version: number
}

function written(value: unknown, editedAs: EditedAs): string {
	if (editedAs === 'picture') return typeof value === 'string' ? value : ''
	return editedAs === 'text' && typeof value === 'string' ? value : JSON.stringify(value, null, 2)
}

function addedEntry({ entryId, value, type, version }: StoredRow & { type: string }): EditedEntry {
	const parsedType: unknown = JSON.parse(type)
	const editedAs = isTextType(parsedType) ? 'text' : 'json'
	return {
		id: entryId,
		label: entryId,
		help: null,
		type: JSON.stringify(parsedType, null, 2),
		editedAs,
		text: written(JSON.parse(value), editedAs),
		version,
	}
}

/** The entries whose saved values hold each uploaded picture's address, each by its id and its name on the Data
 * page, by the picture's id: read from the values as they are now, as they're few and small (at most
 * MAX_DATA_BYTES together). */
export async function entriesHoldingPictures(db: Db) {
	const holding = new Map<string, { id: string; label: string }[]>()
	for (const { entryId, value } of await readRows(db)) {
		const label = isPlatforms(entryId) ? siteDataEntries[entryId].label : entryId
		for (const pictureId of uploadsIn(value))
			holding.set(pictureId, [...(holding.get(pictureId) ?? []), { id: entryId, label }])
	}
	return holding
}

/** Every entry, to edit: the platform's, then those added, by name. */
export async function listEntries(db: Db): Promise<EditedEntry[]> {
	const rows = await readRows(db)
	const platforms = siteDataEntryId.options.map((id): EditedEntry => {
		const { label, help, editedAs, startsAs } = siteDataEntries[id]
		const row = rows.find(({ entryId }) => entryId === id)
		return {
			id,
			label,
			help,
			type: null,
			editedAs,
			text: written(row ? JSON.parse(row.value) : startsAs, editedAs),
			version: row?.version ?? 0,
		}
	})
	const added = rows.flatMap((row) =>
		row.type === null ? [] : [addedEntry({ ...row, type: row.type })],
	)
	return [...platforms, ...added]
}

const refuse = (refusals: readonly EntryRefusal[]) => {
	if (refusals.length)
		throw new ValidationError(refusals.map(({ message }) => message).join('\n'))
}

// Refuses more than all entries may have together.
function refuseTooMuch(rows: readonly StoredRow[]) {
	const bytes = new TextEncoder().encode(rows.map(({ value }) => value).join('')).length
	if (bytes > MAX_DATA_BYTES)
		throw new ValidationError(
			`All entries together would be ${bytes.toLocaleString('en-GB')} bytes. They can be at most ${MAX_DATA_BYTES.toLocaleString('en-GB')}, as they're sent with every page.`,
		)
}

const valuesOf = (rows: readonly StoredRow[]): DataValues => {
	const values: unknown = JSON.parse(allIn(rows).json)
	if (typeof values !== 'object' || values === null) throw new Error('The entries are a group')
	return { ...values }
}

// Refuses a change that leaves a page with a gap, or the data too large: the rows now, and after it.
async function refuseHarm(
	db: Db,
	now: readonly StoredRow[],
	after: readonly StoredRow[],
	toDo: string,
) {
	refuseTooMuch(after)
	await refuseGaps(db, valuesOf(now), valuesOf(after), toDo)
}

/** An added entry as it's sent: its type and its value, parsed. */
export interface AddedValue {
	type: unknown
	value: unknown
}

/** Adds an entry, unless there's one of that name. */
export async function addEntry(
	db: Db,
	id: string,
	{ type, value }: AddedValue,
	savedFrom: string,
): Promise<EditedEntry> {
	refuse(valueRefusals(type, value))
	const row = {
		entryId: id,
		value: JSON.stringify(value),
		type: JSON.stringify(type),
		version: 1,
		savedFrom,
	}
	refuseTooMuch([...(await readRows(db)), row])
	const [added] = await db.insert(siteData).values(row).onConflictDoNothing().returning()
	if (!added) throw new ConflictError(`There's already an entry called ${id}.`)
	return addedEntry(row)
}

const movedOn = () => new ConflictError('This was saved somewhere else after you opened it')

/** Saves an added entry's type and value, if nobody else has saved it since `order.version`. */
export async function saveAddedEntry(
	db: Db,
	id: string,
	{ type, value }: AddedValue,
	order: SaveOrder,
): Promise<EditedEntry> {
	refuse(valueRefusals(type, value))
	const rows = await readRows(db)
	const saving = {
		value: JSON.stringify(value),
		type: JSON.stringify(type),
		version: order.newVersion,
		savedFrom: order.savedFrom,
	}
	const after = rows.map((row) => (row.entryId === id ? { ...row, ...saving } : row))
	await refuseHarm(db, rows, after, 'save this')
	const [saved] = await db
		.update(siteData)
		.set(saving)
		.where(and(eq(siteData.entryId, id), takesSave(siteData, order)))
		.returning({ version: siteData.version })
	if (saved) return addedEntry({ entryId: id, ...saving })
	if (!rows.some(({ entryId }) => entryId === id))
		throw new NotFoundError('This entry was deleted somewhere else')
	throw movedOn()
}

/** Saves one of the platform's entries, if it takes the value and nobody else has saved it since. */
export async function saveEntry(
	db: Db,
	id: SiteDataEntryId,
	value: unknown,
	order: SaveOrder,
): Promise<Pick<EditedEntry, 'text' | 'version'>> {
	const { editedAs } = siteDataEntries[id]
	const taken = takenBy(id, value)
	if ('refusals' in taken) {
		refuse(taken.refusals)
		throw new Error('A value is taken, or refused with why')
	}
	const row = {
		value: JSON.stringify(taken.value),
		version: order.newVersion,
		savedFrom: order.savedFrom,
	}
	// A page may show one of the platform's too (`{{siteLogo}}`), which a value of none takes away.
	const rows = await readRows(db)
	const others = rows.filter(({ entryId }) => entryId !== id)
	await refuseHarm(db, rows, [...others, { entryId: id, type: null, ...row }], 'save this')
	const [saved] = await db
		.insert(siteData)
		.values({ entryId: id, ...row })
		.onConflictDoUpdate({
			target: siteData.entryId,
			set: row,
			setWhere: takesSave(siteData, order),
		})
		.returning({ version: siteData.version })
	if (!saved) throw movedOn()
	return { text: written(taken.value, editedAs), version: saved.version }
}

/** Deletes an entry an admin added, unless a page shows a value of it. One already gone is done. */
export async function deleteEntry(db: Db, id: string): Promise<void> {
	const rows = await readRows(db)
	await refuseHarm(
		db,
		rows,
		rows.filter(({ entryId }) => entryId !== id),
		'delete this',
	)
	await db.delete(siteData).where(eq(siteData.entryId, id))
}
