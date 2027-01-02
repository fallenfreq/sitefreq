// Uploaded pictures (T-302): the file in the site's picture storage (Workers KV) under the
// picture's id, and a row saying what it is.
import type { PictureType } from '@sitefreq/shared/uploads'
import { and, count, desc, eq, inArray, isNull, like, lt, or, sum } from 'drizzle-orm'
import { type Db, isInUseViolation } from '../db.js'
import { sitePages } from '../schemas/page.js'
import { type SitePicture, sitePagePictures, sitePictures } from '../schemas/picture.js'
import { ConflictError } from './errors.js'
import { entriesHoldingPictures } from './siteData/siteData.js'

// A picture as a list shows it.
const pictureColumns = {
	pictureId: sitePictures.pictureId,
	name: sitePictures.name,
	description: sitePictures.description,
	bytes: sitePictures.bytes,
	width: sitePictures.width,
	height: sitePictures.height,
	createdAt: sitePictures.createdAt,
}

/** What's kept beside a picture's file, to answer it by. */
export interface StoredPictureFacts {
	contentType: PictureType
}

const startsWith = (bytes: Uint8Array, start: readonly number[], at = 0) =>
	start.every((byte, i) => bytes[at + i] === byte)
const asBytes = (text: string) => Array.from(text, (letter) => letter.charCodeAt(0))

// What may come before an SVG's first element: space, an XML declaration, comments, a document type.
const BEFORE_AN_ELEMENT = /^(?:\s+|<\?[^]*?\?>|<!--[^]*?-->|<!DOCTYPE[^[>]*(?:\[[^\]]*\]\s*)?>)/
// Far more than a drawing program writes there, and quick to read.
const SVG_STARTS_WITHIN = 16_384

// An SVG is text, known by its first element.
function isSvg(bytes: Uint8Array) {
	let text = new TextDecoder().decode(bytes.subarray(0, SVG_STARTS_WITHIN))
	for (;;) {
		const before = BEFORE_AN_ELEMENT.exec(text)
		if (!before) return /^<(?:[\w.-]+:)?svg[\s/>]/.test(text)
		text = text.slice(before[0].length)
	}
}

/** A picture's type, read from how its file starts: what the browser says of it can't be trusted. */
export function pictureTypeOf(bytes: Uint8Array): PictureType | undefined {
	if (startsWith(bytes, asBytes('RIFF')) && startsWith(bytes, asBytes('WEBP'), 8))
		return 'image/webp'
	if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
	if (startsWith(bytes, [0x89, ...asBytes('PNG\r\n'), 0x1a, 0x0a])) return 'image/png'
	if (startsWith(bytes, asBytes('GIF87a')) || startsWith(bytes, asBytes('GIF89a')))
		return 'image/gif'
	return isSvg(bytes) ? 'image/svg+xml' : undefined
}

/** The picture storage refused a file: its limits, or a fault of its own (`cause`). */
export class PictureNotKept extends Error {}

/** Stores a new picture: its file, then its row, so a row always has its file. */
export async function storePicture(
	db: Db,
	storage: KVNamespace,
	file: ArrayBuffer,
	picture: Pick<SitePicture, 'name' | 'description' | 'contentType' | 'width' | 'height'>,
): Promise<SitePicture> {
	const pictureId = crypto.randomUUID()
	const { contentType } = picture
	const metadata: StoredPictureFacts = { contentType }
	await storage.put(pictureId, file, { metadata }).catch((cause: unknown) => {
		throw new PictureNotKept('The picture storage took no file', { cause })
	})
	try {
		return await db
			.insert(sitePictures)
			.values({ ...picture, pictureId, bytes: file.byteLength })
			.returning()
			.get()
	} catch (error) {
		await storage.delete(pictureId)
		throw error
	}
}

// D1 takes a LIKE pattern of at most 50 bytes, its two `%` among them.
const MOST_SEARCHED_BYTES = 48
/** A word searched for, cut to what D1 takes. */
export const withinSearch = (word: string) => {
	let kept = ''
	for (const letter of word) {
		if (new TextEncoder().encode(kept + letter).length > MOST_SEARCHED_BYTES) break
		kept += letter
	}
	return kept
}

/** The last picture of a list's page, which the next page follows. */
export interface PictureCursor {
	createdAt: Date
	pictureId: string
}

const PICTURES_A_PAGE = 60

/** Pictures, newest first: those with every word searched for in their name or description, and only
 * those nothing uses (no page, no entry of the site's data), if asked. */
export async function listPictures(
	db: Db,
	{
		search,
		isUnused,
		after,
	}: { search: string; isUnused: boolean; after?: PictureCursor | undefined },
) {
	const words = search.split(/\s+/).filter(Boolean).slice(0, 8).map(withinSearch)
	// Those the site's data holds are left out after the query, which asks for that many more.
	const held = isUnused ? await entriesHoldingPictures(db) : new Map<string, unknown>()
	const found = await db
		.select(pictureColumns)
		.from(sitePictures)
		.leftJoin(sitePagePictures, eq(sitePagePictures.pictureId, sitePictures.pictureId))
		.where(
			and(
				isUnused ? isNull(sitePagePictures.pageId) : undefined,
				...words.map((word) =>
					or(
						like(sitePictures.name, `%${word}%`),
						like(sitePictures.description, `%${word}%`),
					),
				),
				after
					? or(
							lt(sitePictures.createdAt, after.createdAt),
							and(
								eq(sitePictures.createdAt, after.createdAt),
								lt(sitePictures.pictureId, after.pictureId),
							),
						)
					: undefined,
			),
		)
		.groupBy(sitePictures.pictureId)
		.orderBy(desc(sitePictures.createdAt), desc(sitePictures.pictureId))
		.limit(PICTURES_A_PAGE + 1 + held.size)
	const pictures = found.filter(({ pictureId }) => !held.has(pictureId))
	const shown = pictures.slice(0, PICTURES_A_PAGE)
	const last = shown.at(-1)
	return {
		pictures: shown,
		next:
			pictures.length > PICTURES_A_PAGE && last
				? { createdAt: last.createdAt, pictureId: last.pictureId }
				: null,
	}
}

/** How many pictures there are, and the bytes their files take. */
export async function spaceUsed(db: Db) {
	const used = await db
		.select({ pictures: count(), bytes: sum(sitePictures.bytes).mapWith(Number) })
		.from(sitePictures)
		.get()
	return { pictures: used?.pictures ?? 0, bytes: used?.bytes ?? 0 }
}

/** What uses a picture: the pages, as they were last saved, and the entries of the site's data. */
export async function usesOf(db: Db, pictureId: string) {
	const [pages, held] = await Promise.all([
		db
			.select({ pageId: sitePages.pageId, name: sitePages.name, slug: sitePages.slug })
			.from(sitePagePictures)
			.innerJoin(sitePages, eq(sitePages.pageId, sitePagePictures.pageId))
			.where(eq(sitePagePictures.pictureId, pictureId))
			.orderBy(sitePages.name),
		entriesHoldingPictures(db),
	])
	return { pages, entries: held.get(pictureId) ?? [] }
}

/** Deletes a picture for good: its row, which the database refuses while a page uses it, then its
 * file; refused first while an entry of the site's data holds it. One already gone is no fault: a delete
 * sent again after a lost answer finds it so. */
export async function deletePicture(db: Db, storage: KVNamespace, pictureId: string) {
	const entries = (await entriesHoldingPictures(db)).get(pictureId)
	if (entries)
		throw new ConflictError(
			`${entries.map(({ label }) => label).join(', ')} in the site's data uses this picture: take it off there first`,
		)
	try {
		await db.delete(sitePictures).where(eq(sitePictures.pictureId, pictureId))
	} catch (error) {
		if (!isInUseViolation(error)) throw error
		throw new ConflictError('A page uses this picture: take it off that page first')
	}
	await storage.delete(pictureId)
}

// D1 binds at most 100 values a statement, the page's own three among them.
const PICTURES_A_WRITE = 90

/**
 * The writes that make a page's pictures those its content names, for the batch that saves it,
 * after the save itself: they change nothing unless that save was taken, which leaves the page
 * with this version and key. A picture that isn't there is left out.
 */
export function recordPicturesUsed(
	db: Db,
	saved: { version: number; savedFrom: string },
	pictureIds: readonly string[],
) {
	const takenSave = and(
		eq(sitePages.savedFrom, saved.savedFrom),
		eq(sitePages.version, saved.version),
	)
	const chunks = Array.from({ length: Math.ceil(pictureIds.length / PICTURES_A_WRITE) }, (_, i) =>
		pictureIds.slice(i * PICTURES_A_WRITE, (i + 1) * PICTURES_A_WRITE),
	)
	return [
		db
			.delete(sitePagePictures)
			.where(
				inArray(
					sitePagePictures.pageId,
					db.select({ pageId: sitePages.pageId }).from(sitePages).where(takenSave),
				),
			),
		...chunks.map((ids) =>
			db.insert(sitePagePictures).select(
				db
					.select({ pageId: sitePages.pageId, pictureId: sitePictures.pictureId })
					.from(sitePages)
					.crossJoin(sitePictures)
					.where(and(takenSave, inArray(sitePictures.pictureId, ids))),
			),
		),
	]
}
