// Page frames (T-300): a page whose content marks where a page goes, with a block of its own
// (@sitefreq/shared/pageFrames), is a frame that other pages are shown in. A page names its frame, or
// has the default; with no default, the platform's own, which is in the client's code. Everything
// else of a frame is a page's.
import { framePagesIn, MAX_FRAME_BYTES } from '@sitefreq/shared/pageFrames'
import { and, eq, exists, isNull, notExists, or, type SQL } from 'drizzle-orm'
import { alias, type SQLiteColumn } from 'drizzle-orm/sqlite-core'
import { type Db, writeTogether } from '../db.js'
import { sitePages } from '../schemas/page.js'
import { NotFoundError, ValidationError } from './errors.js'

/** A frame at a version: what a drawing says it was drawn in. */
export interface FrameVersion {
	pageId: number
	version: number
}

/** A frame as the app draws it. */
export interface PageFrame extends FrameVersion {
	/** Its content as stored, parsed. Not typed further: the page's renderer checks it. */
	content: unknown
}

/** A frame as it's stored. */
export interface StoredFrame extends FrameVersion {
	contentJson: string
}

/** The pages table read as frames, beside the pages shown in them. */
export const frames = alias(sitePages, 'frames')

/** The frame's columns beside a page's, which has columns of the same names. */
export const frameColumns = {
	framePageId: frames.pageId.as('frame_page_id'),
	frameVersion: frames.version.as('frame_version'),
	frameContentJson: frames.contentJson.as('frame_content_json'),
}

/** The frame a page chose, from a row joined on `frames`; null for the default. */
export const frameInRow = (row: {
	framePageId: number | null
	frameVersion: number | null
	frameContentJson: string | null
}): StoredFrame | null =>
	row.framePageId !== null && row.frameVersion !== null && row.frameContentJson !== null
		? {
				pageId: row.framePageId,
				version: row.frameVersion,
				contentJson: row.frameContentJson,
			}
		: null

/** Joins the frame a page is shown in now: the one it chose, else the default. A frame is in none. */
export const isFrameNow = and(
	eq(sitePages.isFrame, false),
	or(
		eq(frames.pageId, sitePages.frameId),
		and(isNull(sitePages.frameId), eq(frames.isDefaultFrame, true)),
	),
)

const same = (drawn: SQLiteColumn, now: SQLiteColumn | number | null): SQL | undefined =>
	now === null
		? isNull(drawn)
		: typeof now === 'number'
			? eq(drawn, now)
			: or(eq(drawn, now), and(isNull(drawn), isNull(now)))

/** Whether an outcome was drawn in this frame: the columns of one joined, a version, or none (the
 * platform's own). */
export const drawnInFrame = (
	outcome: { framePageId: SQLiteColumn; frameVersion: SQLiteColumn },
	frame: { pageId: SQLiteColumn | number; version: SQLiteColumn | number } | null,
) =>
	and(
		same(outcome.framePageId, frame?.pageId ?? null),
		same(outcome.frameVersion, frame?.version ?? null),
	)

/** The default frame, or null where the site has none. */
export const readDefaultFrame = async (db: Db): Promise<StoredFrame | null> =>
	(await db
		.select({
			pageId: sitePages.pageId,
			version: sitePages.version,
			contentJson: sitePages.contentJson,
		})
		.from(sitePages)
		.where(eq(sitePages.isDefaultFrame, true))
		.get()) ?? null

/** A stored frame as the app draws it. */
export const asPageFrame = (stored: StoredFrame | null): PageFrame | null => {
	if (!stored) return null
	const { contentJson, ...version } = stored
	const content: unknown = JSON.parse(contentJson)
	return { ...version, content }
}

/** A stored frame as an answer sends it, its content put in as it's stored (server/storedJson.ts). */
export const frameToSend = (frame: StoredFrame | null, stored: (json: string) => string) =>
	frame && {
		pageId: frame.pageId,
		version: frame.version,
		content: stored(frame.contentJson),
	}

/** What a save writes of a page beside its content: whether it's a frame, which then has none of its
 * own. A second place for a page is refused, and a frame too large to be in every answer. */
export function frameValues(contentJson: string) {
	const places = framePagesIn(contentJson)
	if (places === 0) return { isFrame: false }
	if (places > 1)
		throw new ValidationError(
			`This has ${places} frame-page blocks. A page frame has one, where each page goes: take the others out.`,
		)
	const bytes = new TextEncoder().encode(contentJson).length
	if (bytes > MAX_FRAME_BYTES)
		throw new ValidationError(
			`This page frame is ${bytes.toLocaleString('en-GB')} bytes. It can be at most ${MAX_FRAME_BYTES.toLocaleString('en-GB')}, as it's sent with every page shown in it.`,
		)
	return { isFrame: true, frameId: null }
}

const usersOf = alias(sitePages, 'pages_in_frame')

/** For the write's own `where`: whether a page may be saved with this content, or deleted (none). A
 * frame that pages are shown in stays one, so nothing can choose it in between. */
export const frameNotNeeded = (db: Db, contentJson: string | null): SQL | undefined =>
	contentJson !== null && framePagesIn(contentJson) > 0
		? undefined
		: and(
				eq(sitePages.isDefaultFrame, false),
				notExists(
					db
						.select({ pageId: usersOf.pageId })
						.from(usersOf)
						.where(eq(usersOf.frameId, sitePages.pageId)),
				),
			)

const NAMED_AT_MOST = 5

/** Says why a page wasn't taken as no frame, if that's why: it's the default, or pages use it. */
export async function refuseNeededFrame(db: Db, pageId: number, toDo: string): Promise<void> {
	const [[frame], users] = await db.batch([
		db
			.select({ isDefaultFrame: sitePages.isDefaultFrame })
			.from(sitePages)
			.where(eq(sitePages.pageId, pageId)),
		db
			.select({ name: sitePages.name })
			.from(sitePages)
			.where(eq(sitePages.frameId, pageId))
			.orderBy(sitePages.name),
	])
	if (frame?.isDefaultFrame)
		throw new ValidationError(
			`This is the default page frame. Use another as the default before you ${toDo}.`,
		)
	if (users.length === 0) return
	const more = users.length - NAMED_AT_MOST
	const names = users.slice(0, NAMED_AT_MOST).map(({ name }) => `“${name}”`)
	throw new ValidationError(
		`Pages use this page frame: ${names.join(', ')}${more > 0 ? ` and ${more} more` : ''}. Give them another before you ${toDo}.`,
	)
}

/** Deletes a page, unless it's a frame that's needed; what was deleted, or none if it wasn't there. */
export async function deletePage(db: Db, pageId: number) {
	const [deleted] = await db
		.delete(sitePages)
		.where(and(eq(sitePages.pageId, pageId), frameNotNeeded(db, null)))
		.returning({ pageId: sitePages.pageId })
	if (!deleted) await refuseNeededFrame(db, pageId, 'delete it')
	return deleted
}

// That a page with this ID is a frame, in the write that names it.
const isAFrame = (db: Db, pageId: number) =>
	exists(
		db
			.select({ pageId: frames.pageId })
			.from(frames)
			.where(and(eq(frames.pageId, pageId), eq(frames.isFrame, true))),
	)

/** Refuses a page that isn't a frame, or isn't there. */
export async function mustBeFrame(db: Db, pageId: number): Promise<void> {
	const page = await db
		.select({ isFrame: sitePages.isFrame })
		.from(sitePages)
		.where(eq(sitePages.pageId, pageId))
		.get()
	if (!page) throw new NotFoundError('Page frame not found')
	if (!page.isFrame) throw new ValidationError("That page isn't a page frame")
}

/** Shows a page in a frame, or in the default (null). */
export async function chooseFrame(db: Db, pageId: number, frameId: number | null): Promise<void> {
	const [chosen] = await db
		.update(sitePages)
		.set({ frameId })
		.where(
			and(
				eq(sitePages.pageId, pageId),
				eq(sitePages.isFrame, false),
				frameId === null ? undefined : isAFrame(db, frameId),
			),
		)
		.returning({ pageId: sitePages.pageId })
	if (chosen) return
	if (frameId !== null) await mustBeFrame(db, frameId)
	const page = await db
		.select({ pageId: sitePages.pageId })
		.from(sitePages)
		.where(eq(sitePages.pageId, pageId))
		.get()
	if (!page) throw new NotFoundError('Page not found')
	throw new ValidationError("A page frame can't be shown in another")
}

/** Makes a frame the default, or the platform's own (null). */
export async function chooseDefaultFrame(db: Db, pageId: number | null): Promise<void> {
	if (pageId !== null) await mustBeFrame(db, pageId)
	await writeTogether(db, [
		db
			.update(sitePages)
			.set({ isDefaultFrame: false })
			.where(
				and(
					eq(sitePages.isDefaultFrame, true),
					pageId === null ? undefined : isAFrame(db, pageId),
				),
			),
		...(pageId === null
			? []
			: [
					db
						.update(sitePages)
						.set({ isDefaultFrame: true })
						.where(and(eq(sitePages.pageId, pageId), eq(sitePages.isFrame, true))),
				]),
	])
}
