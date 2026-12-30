import {
	isPageSlug,
	isSlug,
	notAPageSlug,
	notASlug,
	slugCase,
	slugify,
} from '@sitefreq/shared/slug'
import { eq, getColumnTable, inArray } from 'drizzle-orm'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import { z } from 'zod'
import { type Db, isUniqueViolation } from '../db.js'
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors.js'

// What a name column accepts (a page's, a collection's, a marker's title), on top of its type:
// trimmed, then not empty, its length counted once trimmed.
export const nameRule = (column: z.ZodString) => z.string().trim().pipe(column.min(1))

// What a collection's slug column accepts: what a slug may hold, in a slug's case
// (@sitefreq/shared/slug), its length counted after that.
export const slugRule = (column: z.ZodString) =>
	z.string().overwrite(slugCase).pipe(column.min(1).refine(isSlug, notASlug))

// What a page's slug column accepts: as a collection's, with `/` between parts (`about/team`), its
// length that of the whole.
export const pageSlugRule = (column: z.ZodString) =>
	z.string().overwrite(slugCase).pipe(column.min(1).refine(isPageSlug, notAPageSlug))

/** What a read by address takes: any text, as a visitor can type any address (`/about.html`), read
 * by the rule a slug is saved by (`slugRule`, `pageSlugRule`) as the slug it names, or null when it can't be one.
 * The read then answers that nothing is there, as for a slug no row has, rather than refusing it. */
export const addressOf = (rule: z.ZodType<string>) =>
	z.string().transform((text) => {
		const read = rule.safeParse(text)
		return read.success ? read.data : null
	})

// The row a write is for is there, or the answer is 404: the check that reads before the write
// (docs/database.md, "How we use it").
export async function mustExist(db: Db, key: SQLiteColumn, id: number, notFound: string) {
	const row = await db
		.select({ key })
		.from(getColumnTable<SQLiteTable>(key))
		.where(eq(key, id))
		.get()
	if (!row) throw new NotFoundError(notFound)
}

// Each value but `undefined`, written so TypeScript can follow it in a generic function (an
// `Exclude` of `undefined` it can't).
type WithDefinedValues<T extends object> = {
	[K in keyof T]?: NonNullable<T[K]> | (T[K] & null)
}

export function definedFields<T extends object>(obj: T): WithDefinedValues<T> {
	const defined: WithDefinedValues<T> = {}
	for (const key in obj) {
		const value = obj[key]
		if (Object.hasOwn(obj, key) && value !== undefined) defined[key] = value
	}
	return defined
}

// The slug with its ending, both within the column's length: the slug is cut to make room, and
// half a character or a hyphen left at the cut goes.
const withinLength = (slug: string, ending: string, length = Infinity) =>
	slug.length + ending.length <= length
		? slug + ending
		: slug
				.slice(0, length - ending.length)
				.replace(/[\uD800-\uDBFF]$/, '')
				.replace(/-+$/, '') + ending

// A slug made from a name: the name's own or, while that's taken, with -2, -3… added, each within
// the slug column's length so the row's address accepts it. One read finds which of the next 50
// are taken (D1 binds at most 100 values a query), then the first free one is inserted. The
// unique index still decides: one another request takes meanwhile moves this on to the next. A
// slug `isTaken` names (a platform word, for a page), or the column `alsoInUse` holds (a page's old
// addresses), is skipped as one in use is; that column is read by its own query, so each keeps to
// 50 bound values. It always ends: there are only so many rows, and a round whose every slug
// `isTaken` names is refused, taking that rule to claim every number (a site's route matching every
// address that starts `/shop`).
export async function insertWithUniqueSlug<T>(
	db: Db,
	insert: (slug: string) => Promise<T>,
	name: string,
	column: SQLiteColumn,
	{
		isTaken = () => false,
		alsoInUse,
	}: { isTaken?: (slug: string) => boolean; alsoInUse?: SQLiteColumn } = {},
): Promise<T> {
	const slug = slugify(name)
	if (!slug) throw new ValidationError('A name needs a letter or a number for its address')
	const inUse = (held: SQLiteColumn, candidates: string[]) =>
		db
			.select({ slug: held })
			.from(getColumnTable<SQLiteTable>(held))
			.where(inArray(held, candidates))
	for (let first = 1; ; first += 50) {
		const candidates = Array.from({ length: 50 }, (_, i) =>
			withinLength(slug, first + i === 1 ? '' : `-${first + i}`, column.length),
		)
		const taken = (
			await Promise.all([
				inUse(column, candidates),
				alsoInUse ? inUse(alsoInUse, candidates) : [],
			])
		).flat()
		const takenSlugs = new Set(taken.map((row) => row.slug))
		if (candidates.every(isTaken))
			throw new ValidationError(
				'Every address made from this name is taken: choose another name',
			)
		for (const candidate of candidates.filter((c) => !takenSlugs.has(c) && !isTaken(c))) {
			try {
				return await insert(candidate)
			} catch (error) {
				if (!isUniqueViolation(error, column)) throw error
			}
		}
	}
}

// A write that saves a slug the admin chose: if another row has it, the answer is 409.
export async function conflictIfSlugTaken<T>(write: Promise<T>, column: SQLiteColumn): Promise<T> {
	try {
		return await write
	} catch (error) {
		if (isUniqueViolation(error, column)) throw new ConflictError('That slug is already in use')
		throw error
	}
}
