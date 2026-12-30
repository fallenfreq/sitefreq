// Published pages and collections drawn ahead of time in an admin's browser (T-279): which have no
// known outcome for what they'd be drawn from now, and storing one. An outcome records what it was
// drawn from, so one stored from inputs that changed meanwhile is simply not current: nothing stale
// is ever taken for current. A drawing's part, and a page's content, are kept in the site's drawing
// storage (T-306), streamed into a visitor's answer: read from D1 they cost Cloudflare's CPU by
// their size. D1 says what's current; the storage only holds the bytes its rows name.
import canonicalize from 'canonicalize'
import { and, eq, isNull, ne, notInArray, or } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { alias, type SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { WaitUntil } from '../auth/sessions.js'
import { type Db, writeTogether } from '../db.js'
import {
	collectionDrawingRefusals,
	collectionDrawings,
	DRAWING_REFUSALS,
	pageDrawingRefusals,
	pageDrawings,
	siteFrames,
} from '../schemas/drawing.js'
import { sitePages } from '../schemas/page.js'
import { siteDesign } from '../schemas/siteDesign.js'
import { siteTags } from '../schemas/tag.js'
import { collectionFingerprint, type CollectionReads } from './collectionFingerprint.js'
import { hexDigest } from './digest.js'
import { DRAWING_END_MARK, joinDrawing } from './drawingCut.js'
import {
	collectionPrefix,
	contentKey,
	newPartKey,
	pagePrefix,
	scriptSafeJson,
} from './drawingKeys.js'
import { ConflictError } from './errors.js'
import {
	asPageFrame,
	drawnInFrame,
	frameColumns,
	frameInRow,
	frames,
	type FrameVersion,
	isFrameNow,
	type PageFrame,
	readDefaultFrame,
	type StoredFrame,
} from './pageFrames.js'
import { type PublishedThemes, publishedThemes } from './publishedThemes.js'
import { readSiteData, siteDataFingerprint } from './siteData/siteData.js'

/** Why there's no drawing (schemas/drawing.ts). */
export type DrawingRefusal = (typeof DRAWING_REFUSALS)[number]

/** A drawing cut into its frame and part, or why there's none, with the words an admin is told. */
export type DrawingOutcome =
	| { kind: 'drawing'; frame: string; part: string }
	| { kind: 'refusal'; reason: DrawingRefusal; why: string }

/** What an admin's page draws: the published pages and collections with no outcome for what they'd
 * be drawn from now, the release they're drawn by, and the themes and saved data they're drawn with. None while the
 * stylesheet doesn't say which themes are on: until it does, nothing is drawn. */
export interface NotCurrent {
	releaseStamp: string
	publishedThemes: PublishedThemes | null
	/** Every entry's value, as JSON text. */
	siteData: string
	siteDataFingerprint: string
	/** The frame of every page that chose none, and of every collection; none, the platform's own. */
	defaultFrame: PageFrame | null
	pages: { pageId: number; slug: string }[]
	collections: { tagId: number; slug: string }[]
}

/** A collection's route's reads, as the server makes them. */
export type ReadCollection = (slug: string) => Promise<CollectionReads>

const themesIn = (stored: string | null | undefined): PublishedThemes | null =>
	stored ? (publishedThemes.safeParse(JSON.parse(stored)).data ?? null) : null

// An outcome's columns that say it was drawn by this release with the themes on now. Whether it was
// drawn with the site's saved data as it is now is asked beside it, by its fingerprint.
const drawnNow = (
	outcome: { releaseStamp: SQLiteColumn; publishedThemes: SQLiteColumn },
	releaseStamp: string,
) =>
	and(
		eq(outcome.releaseStamp, releaseStamp),
		eq(outcome.publishedThemes, siteDesign.publishedThemes),
	)

// An outcome of the page in the row, drawn from the page as it is now.
const ofThePageNow = (
	outcome: typeof pageDrawings | typeof pageDrawingRefusals,
	releaseStamp: string,
	dataFingerprint: string,
) =>
	and(
		eq(outcome.siteDataFingerprint, dataFingerprint),
		eq(outcome.pageId, sitePages.pageId),
		eq(outcome.version, sitePages.version),
		eq(outcome.slug, sitePages.slug),
		eq(outcome.name, sitePages.name),
		or(
			eq(outcome.imageUrl, sitePages.imageUrl),
			and(isNull(outcome.imageUrl), isNull(sitePages.imageUrl)),
		),
		drawnInFrame(outcome, frames),
		drawnNow(outcome, releaseStamp),
	)

/** What has no outcome for what it'd be drawn from now. Pages are compared by their columns; each
 * published collection's reads are made and fingerprinted. Nothing, on a site with no drawing
 * storage: nothing can be stored. */
export async function listNotCurrent(
	db: Db,
	releaseStamp: string,
	readCollection: ReadCollection,
	storage: KVNamespace | undefined,
): Promise<NotCurrent> {
	const [siteData, defaultFrame] = await Promise.all([readSiteData(db), readDefaultFrame(db)])
	const dataFingerprint = await siteDataFingerprint(siteData)
	const drawnWith = {
		releaseStamp,
		siteData: siteData.json,
		siteDataFingerprint: dataFingerprint,
		defaultFrame: asPageFrame(defaultFrame),
	}
	const [designs, pages, collections, collectionOutcomes, collectionRefusals] = await db.batch([
		db.select({ publishedThemes: siteDesign.publishedThemes }).from(siteDesign),
		db
			.select({ pageId: sitePages.pageId, slug: sitePages.slug })
			.from(sitePages)
			.crossJoin(siteDesign)
			.leftJoin(frames, isFrameNow)
			.leftJoin(pageDrawings, ofThePageNow(pageDrawings, releaseStamp, dataFingerprint))
			.leftJoin(
				pageDrawingRefusals,
				ofThePageNow(pageDrawingRefusals, releaseStamp, dataFingerprint),
			)
			.where(
				and(
					eq(sitePages.published, true),
					isNull(pageDrawings.pageId),
					isNull(pageDrawingRefusals.pageId),
				),
			),
		db
			.select({ tagId: siteTags.tagId, slug: siteTags.slug })
			.from(siteTags)
			.where(eq(siteTags.published, true)),
		db
			.select({
				tagId: collectionDrawings.tagId,
				fingerprint: collectionDrawings.fingerprint,
			})
			.from(collectionDrawings)
			.innerJoin(siteDesign, drawnNow(collectionDrawings, releaseStamp))
			.where(
				and(
					eq(collectionDrawings.siteDataFingerprint, dataFingerprint),
					drawnInFrame(collectionDrawings, defaultFrame),
				),
			),
		db
			.select({
				tagId: collectionDrawingRefusals.tagId,
				fingerprint: collectionDrawingRefusals.fingerprint,
			})
			.from(collectionDrawingRefusals)
			.innerJoin(siteDesign, drawnNow(collectionDrawingRefusals, releaseStamp))
			.where(
				and(
					eq(collectionDrawingRefusals.siteDataFingerprint, dataFingerprint),
					drawnInFrame(collectionDrawingRefusals, defaultFrame),
				),
			),
	])
	const themes = themesIn(designs[0]?.publishedThemes)
	if (!themes) return { ...drawnWith, publishedThemes: null, pages: [], collections: [] }
	if (!storage) return { ...drawnWith, publishedThemes: themes, pages: [], collections: [] }
	const drawnFrom = new Map(
		[...collectionOutcomes, ...collectionRefusals].map((row) => [row.tagId, row.fingerprint]),
	)
	const notCurrent = []
	for (const collection of collections) {
		const drawn = drawnFrom.get(collection.tagId)
		if (
			!drawn
			|| drawn !== (await collectionFingerprint(await readCollection(collection.slug)))
		)
			notCurrent.push(collection)
	}
	return { ...drawnWith, publishedThemes: themes, pages, collections: notCurrent }
}

/** What every outcome says it was drawn from besides its own inputs. */
interface DrawnWith {
	/** The release that drew it, which the call is from. */
	releaseStamp: string
	publishedThemes: PublishedThemes
	siteDataFingerprint: string
	/** The page frame it was drawn in, or none: the platform's own, or a page that's a frame. */
	frame: FrameVersion | null
	outcome: DrawingOutcome
}

/** A page's outcome to store, with what the page was when it was read. */
export interface PageOutcomeSave extends DrawnWith {
	pageId: number
	page: { version: number; slug: string; name: string; imageUrl: string | null }
}

/** A collection's outcome to store, with its reads' fingerprint. */
export interface CollectionOutcomeSave extends DrawnWith {
	tagId: number
	fingerprint: string
}

/** What was stored: a drawing, or why there's none (rule 8's refusals, found here, among them). */
export type StoredOutcome =
	{ kind: 'drawing' } | { kind: 'refusal'; reason: DrawingRefusal; why: string }

/** Why a drawing, as served, isn't body content only (T-279, rule 8). */
export type BodyContentFault =
	| { kind: 'metadata-content'; element: string }
	/** Its end mark (drawingCut.ts) isn't a comment of its own at its end: something the drawing
	 * leaves open swallowed it. */
	| { kind: 'open-at-end' }
	/** It holds its end mark already, so its end can't be checked. */
	| { kind: 'holds-end-mark' }

/** Finds why a drawing isn't body content only, or none (the context's: only a Worker has the
 * reader it takes). */
export type FindBodyContentFault = (drawing: string) => Promise<BodyContentFault | null>

const CHANGED = 'It changed while it was drawn: it will be drawn again'

// The themes on now, as the stylesheet stores them, when they're the ones the drawing was made with.
async function storedThemesIfSame(db: Db, sent: PublishedThemes): Promise<string> {
	const design = await db
		.select({ publishedThemes: siteDesign.publishedThemes })
		.from(siteDesign)
		.get()
	const stored = design?.publishedThemes
	const now = themesIn(stored)
	if (!stored || !now || canonicalize(now) !== canonicalize(sent))
		throw new ConflictError(CHANGED)
	return stored
}

// A drawing that isn't body content only is stored as why there's none. Checked as it's served,
// joined: a part checked alone could end in a tag left open, which takes its frame's end as
// attributes. Neither comes of what an admin writes, so the code that drew it needs fixing: it's
// logged too, as a bug met drawing in the browser is (docs/errors.md, "Reports of browser problems").
async function checkedOutcome(
	outcome: DrawingOutcome,
	bodyContentFault: FindBodyContentFault,
	drawn: string,
): Promise<DrawingOutcome> {
	if (outcome.kind === 'refusal') return outcome
	const drawing = joinDrawing(outcome)
	const fault = await bodyContentFault(drawing)
	if (fault === null) return outcome
	const refusal: DrawingOutcome =
		fault.kind === 'metadata-content'
			? {
					kind: 'refusal',
					reason: 'metadata-content',
					why: `It holds a <${fault.element}> element, which belongs in a page's head`,
				}
			: {
					kind: 'refusal',
					reason: 'open-at-end',
					why:
						fault.kind === 'open-at-end'
							? 'It ends inside something left open (a tag, a comment, a quote or a text area), which would swallow the rest of the page'
							: `It holds the comment that marks where a drawing ends (<!--${DRAWING_END_MARK}-->), so its end can't be checked`,
				}
	console.error(`${drawn} couldn't be drawn for visitors:`, refusal.why)
	return refusal
}

// A frame's key: the release, the themes and its HTML, hashed.
const frameKeyOf = (releaseStamp: string, publishedThemes: string, html: string) => {
	const text = canonicalize({ releaseStamp, publishedThemes, html })
	if (text === undefined) throw new Error('A frame is always JSON')
	return hexDigest('SHA-256', text)
}

// Frames no drawing has any more, after the batch's other writes.
const unusedFramesDeleted = (db: Db) =>
	db
		.delete(siteFrames)
		.where(
			and(
				notInArray(
					siteFrames.frameKey,
					db.select({ frameKey: pageDrawings.frameKey }).from(pageDrawings),
				),
				notInArray(
					siteFrames.frameKey,
					db.select({ frameKey: collectionDrawings.frameKey }).from(collectionDrawings),
				),
			),
		)

// The writes that store an outcome: its row, in place of either kind before it, then the frames no
// drawing has any more deleted.
async function outcomeWrites(
	db: Db,
	outcome: DrawingOutcome,
	partKey: string,
	drawnWith: { releaseStamp: string; publishedThemes: string },
	writes: {
		drawing: (frameKey: string, partKey: string) => BatchItem<'sqlite'>
		refusal: (reason: DrawingRefusal, why: string) => BatchItem<'sqlite'>
		dropDrawing: BatchItem<'sqlite'>
		dropRefusal: BatchItem<'sqlite'>
	},
): Promise<BatchItem<'sqlite'>[]> {
	if (outcome.kind === 'refusal')
		return [
			writes.refusal(outcome.reason, outcome.why),
			writes.dropDrawing,
			unusedFramesDeleted(db),
		]
	const frameKey = await frameKeyOf(
		drawnWith.releaseStamp,
		drawnWith.publishedThemes,
		outcome.frame,
	)
	return [
		db.insert(siteFrames).values({ frameKey, html: outcome.frame }).onConflictDoNothing(),
		writes.drawing(frameKey, partKey),
		writes.dropRefusal,
		unusedFramesDeleted(db),
	]
}

const storedAs = (outcome: DrawingOutcome): StoredOutcome =>
	outcome.kind === 'drawing'
		? { kind: 'drawing' }
		: { kind: 'refusal', reason: outcome.reason, why: outcome.why }

/** Where outcomes' pieces are kept, and how their old ones are deleted after the answer. */
export interface DrawingKeeping {
	storage: KVNamespace
	waitUntil: WaitUntil
}

// Deletes these keys after the answer: one that stays only takes room, so a failure is logged.
function deletedLater({ storage, waitUntil }: DrawingKeeping, keys: readonly string[]) {
	if (keys.length === 0) return
	waitUntil(
		Promise.all(keys.map((key) => storage.delete(key))).catch((error: unknown) => {
			console.error("A drawing's old copies couldn't be deleted:", error)
		}),
	)
}

/** Stores a page's outcome, if the page and the themes on are still what it was drawn from: a
 * drawing's part, and the page's content where its version has no copy yet, in the storage first,
 * then the row naming them. */
export async function storePageOutcome(
	db: Db,
	keeping: DrawingKeeping,
	save: PageOutcomeSave,
	bodyContentFault: FindBodyContentFault,
): Promise<StoredOutcome> {
	const { pageId, page } = save
	// The page's last stored drawing, and the page's content, read with the page it's checked
	// against, so it's that version's: only where the last drawing is of another version (one of
	// this version had its copy written before its row). A refusal reads it too, then, unused: one
	// query.
	const contentToCopy = alias(sitePages, 'content_to_copy')
	const now = await db
		.select({
			version: sitePages.version,
			slug: sitePages.slug,
			name: sitePages.name,
			imageUrl: sitePages.imageUrl,
			lastVersion: pageDrawings.version,
			lastPartKey: pageDrawings.partKey,
			content: contentToCopy.contentJson,
		})
		.from(sitePages)
		.leftJoin(pageDrawings, eq(pageDrawings.pageId, sitePages.pageId))
		.leftJoin(
			contentToCopy,
			and(
				eq(contentToCopy.pageId, sitePages.pageId),
				or(isNull(pageDrawings.version), ne(pageDrawings.version, sitePages.version)),
			),
		)
		.where(and(eq(sitePages.pageId, pageId), eq(sitePages.published, true)))
		.get()
	const { lastVersion, lastPartKey, content, ...inputs } = now ?? {}
	if (!now || canonicalize(inputs) !== canonicalize(page)) throw new ConflictError(CHANGED)
	const drawnWith = {
		releaseStamp: save.releaseStamp,
		publishedThemes: await storedThemesIfSame(db, save.publishedThemes),
		siteDataFingerprint: save.siteDataFingerprint,
	}
	const outcome = await checkedOutcome(save.outcome, bodyContentFault, `The page ${page.slug}`)
	const partKey = newPartKey(pagePrefix(pageId))
	if (outcome.kind === 'drawing')
		await Promise.all([
			keeping.storage.put(partKey, outcome.part),
			content == null
				? null
				: keeping.storage.put(contentKey(pageId, page.version), scriptSafeJson(content)),
		])
	const row = { pageId, ...page, ...drawnWith, ...drawnFrame(save.frame) }
	const writes = await outcomeWrites(db, outcome, partKey, drawnWith, {
		drawing: (frameKey, partKey) =>
			db
				.insert(pageDrawings)
				.values({ ...row, frameKey, partKey })
				.onConflictDoUpdate({
					target: pageDrawings.pageId,
					set: { ...row, frameKey, partKey },
				}),
		refusal: (reason, why) =>
			db
				.insert(pageDrawingRefusals)
				.values({ ...row, reason, why })
				.onConflictDoUpdate({
					target: pageDrawingRefusals.pageId,
					set: { ...row, reason, why },
				}),
		dropDrawing: db.delete(pageDrawings).where(eq(pageDrawings.pageId, pageId)),
		dropRefusal: db.delete(pageDrawingRefusals).where(eq(pageDrawingRefusals.pageId, pageId)),
	})
	await writeTogether(db, writes)
	// What the replaced drawing had: its part, and its version's content once the page is past it
	// (a drawing at the same version may still name it). The one read at the start is the only one
	// that can be known: one stored in between leaves copies that only take room.
	deletedLater(keeping, [
		...(lastPartKey ? [lastPartKey] : []),
		...(lastVersion != null && lastVersion < page.version
			? [contentKey(pageId, lastVersion)]
			: []),
	])
	return storedAs(outcome)
}

/** Stores a collection's outcome, if its reads and the themes on are still what it was drawn
 * from: a drawing's part in the storage first, then the row naming it. */
export async function storeCollectionOutcome(
	db: Db,
	keeping: DrawingKeeping,
	save: CollectionOutcomeSave,
	readCollection: ReadCollection,
	bodyContentFault: FindBodyContentFault,
): Promise<StoredOutcome> {
	const { tagId, fingerprint } = save
	const collection = await db
		.select({ slug: siteTags.slug, lastPartKey: collectionDrawings.partKey })
		.from(siteTags)
		.leftJoin(collectionDrawings, eq(collectionDrawings.tagId, siteTags.tagId))
		.where(and(eq(siteTags.tagId, tagId), eq(siteTags.published, true)))
		.get()
	if (
		!collection
		|| fingerprint !== (await collectionFingerprint(await readCollection(collection.slug)))
	)
		throw new ConflictError(CHANGED)
	const drawnWith = {
		releaseStamp: save.releaseStamp,
		publishedThemes: await storedThemesIfSame(db, save.publishedThemes),
		siteDataFingerprint: save.siteDataFingerprint,
	}
	const outcome = await checkedOutcome(
		save.outcome,
		bodyContentFault,
		`The collection ${collection.slug}`,
	)
	const partKey = newPartKey(collectionPrefix(tagId))
	if (outcome.kind === 'drawing') await keeping.storage.put(partKey, outcome.part)
	const row = { tagId, fingerprint, ...drawnWith, ...drawnFrame(save.frame) }
	const writes = await outcomeWrites(db, outcome, partKey, drawnWith, {
		drawing: (frameKey, partKey) =>
			db
				.insert(collectionDrawings)
				.values({ ...row, frameKey, partKey })
				.onConflictDoUpdate({
					target: collectionDrawings.tagId,
					set: { ...row, frameKey, partKey },
				}),
		refusal: (reason, why) =>
			db
				.insert(collectionDrawingRefusals)
				.values({ ...row, reason, why })
				.onConflictDoUpdate({
					target: collectionDrawingRefusals.tagId,
					set: { ...row, reason, why },
				}),
		dropDrawing: db.delete(collectionDrawings).where(eq(collectionDrawings.tagId, tagId)),
		dropRefusal: db
			.delete(collectionDrawingRefusals)
			.where(eq(collectionDrawingRefusals.tagId, tagId)),
	})
	await writeTogether(db, writes)
	deletedLater(keeping, collection.lastPartKey ? [collection.lastPartKey] : [])
	return storedAs(outcome)
}

/** Deletes everything a page or collection kept in the drawing storage, after the answer: under its
 * prefix, so copies no row names go too (a failed write's, a race's). A list gives up to 1,000 keys,
 * far more than one page keeps. */
export function forgetDrawings(keeping: DrawingKeeping, prefix: string) {
	keeping.waitUntil(
		(async () => {
			const { keys } = await keeping.storage.list({ prefix })
			await Promise.all(keys.map(({ name }) => keeping.storage.delete(name)))
		})().catch((error: unknown) => {
			console.error(`Drawings under ${prefix} couldn't be deleted:`, error)
		}),
	)
}

// What an outcome's row says of the page frame it was drawn in.
const drawnFrame = (frame: FrameVersion | null) => ({
	framePageId: frame?.pageId ?? null,
	frameVersion: frame?.version ?? null,
})

/** A stored drawing, as it's served: its frame, and where its part is. */
interface ServedDrawing {
	/** The frame, with nothing between its marks (drawingCut.ts). */
	frame: string
	/** The part's key in the drawing storage. */
	partKey: string
	/** The fingerprint of the site's saved data it was drawn with: current only while that's the
	 * data now, which the server reads for every page. */
	siteDataFingerprint: string
	/** The page frame it was drawn in, or none: current only while that's the frame now. */
	drawnIn: FrameVersion | null
}

const versionOf = (pageId: number | null, version: number | null): FrameVersion | null =>
	pageId !== null && version !== null ? { pageId, version } : null

/** What a page is answered with: the themes on, and its drawing by this release with them, if it
 * has one, with the page as it was drawn and where its content is, which the drawing was drawn
 * from (stored for a script: drawingKeys.ts). */
export interface PageServing {
	publishedThemes: PublishedThemes | null
	drawing:
		| (ServedDrawing & {
				page: PageOutcomeSave['page']
				contentKey: string
				/** The page frame it chose, as it's stored; none is the default. */
				chosenFrame: StoredFrame | null
		  })
		| null
}

/** What a collection is answered with: the themes on, and its drawing by this release with them, if
 * it has one, with its reads' fingerprint as they were drawn. */
export interface CollectionServing {
	publishedThemes: PublishedThemes | null
	drawing: (ServedDrawing & { fingerprint: string }) | null
}

/** The published page with this slug's stored drawing by this release with the themes on now, of the
 * page's version now, and those themes: one read, by the page's slug and its drawing's and frame's
 * keys. */
export async function pageServing(
	db: Db,
	slug: string,
	releaseStamp: string,
): Promise<PageServing> {
	const row = await db
		.select({
			publishedThemes: siteDesign.publishedThemes,
			frame: siteFrames.html,
			pageId: pageDrawings.pageId,
			partKey: pageDrawings.partKey,
			siteDataFingerprint: pageDrawings.siteDataFingerprint,
			version: pageDrawings.version,
			slug: pageDrawings.slug,
			name: pageDrawings.name,
			imageUrl: pageDrawings.imageUrl,
			drawnInPageId: pageDrawings.framePageId,
			drawnInVersion: pageDrawings.frameVersion,
			chosenFrameId: sitePages.frameId,
			...frameColumns,
		})
		.from(siteDesign)
		.leftJoin(sitePages, and(eq(sitePages.slug, slug), eq(sitePages.published, true)))
		.leftJoin(frames, isFrameNow)
		.leftJoin(
			pageDrawings,
			and(
				eq(pageDrawings.pageId, sitePages.pageId),
				// Drawn from the content of the version the page is now.
				eq(pageDrawings.version, sitePages.version),
				drawnInFrame(pageDrawings, frames),
				drawnNow(pageDrawings, releaseStamp),
			),
		)
		.leftJoin(siteFrames, eq(siteFrames.frameKey, pageDrawings.frameKey))
		.get()
	return {
		publishedThemes: themesIn(row?.publishedThemes),
		drawing:
			row
			&& row.frame !== null
			&& row.pageId !== null
			&& row.partKey !== null
			&& row.siteDataFingerprint !== null
			&& row.version !== null
			&& row.slug !== null
			&& row.name !== null
				? {
						frame: row.frame,
						partKey: row.partKey,
						siteDataFingerprint: row.siteDataFingerprint,
						page: {
							version: row.version,
							slug: row.slug,
							name: row.name,
							imageUrl: row.imageUrl,
						},
						contentKey: contentKey(row.pageId, row.version),
						drawnIn: versionOf(row.drawnInPageId, row.drawnInVersion),
						chosenFrame: row.chosenFrameId === null ? null : frameInRow(row),
					}
				: null,
	}
}

/** The published collection with this slug's stored drawing by this release with the themes on now,
 * and those themes: one read, by the collection's slug and its drawing's and frame's keys. */
export async function collectionServing(
	db: Db,
	slug: string,
	releaseStamp: string,
): Promise<CollectionServing> {
	const row = await db
		.select({
			publishedThemes: siteDesign.publishedThemes,
			frame: siteFrames.html,
			partKey: collectionDrawings.partKey,
			siteDataFingerprint: collectionDrawings.siteDataFingerprint,
			fingerprint: collectionDrawings.fingerprint,
			drawnInPageId: collectionDrawings.framePageId,
			drawnInVersion: collectionDrawings.frameVersion,
		})
		.from(siteDesign)
		.leftJoin(siteTags, and(eq(siteTags.slug, slug), eq(siteTags.published, true)))
		.leftJoin(
			collectionDrawings,
			and(
				eq(collectionDrawings.tagId, siteTags.tagId),
				drawnNow(collectionDrawings, releaseStamp),
			),
		)
		.leftJoin(siteFrames, eq(siteFrames.frameKey, collectionDrawings.frameKey))
		.get()
	return {
		publishedThemes: themesIn(row?.publishedThemes),
		drawing:
			row
			&& row.frame !== null
			&& row.partKey !== null
			&& row.fingerprint !== null
			&& row.siteDataFingerprint !== null
				? {
						frame: row.frame,
						partKey: row.partKey,
						fingerprint: row.fingerprint,
						siteDataFingerprint: row.siteDataFingerprint,
						drawnIn: versionOf(row.drawnInPageId, row.drawnInVersion),
					}
				: null,
	}
}
