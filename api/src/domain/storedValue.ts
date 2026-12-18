// A setting's value as the database stores it (T-185's "A stored value"): the theme file's form,
// with each read of a part, token or spec part swapped for a number whose row is in a read table.
// The swap happens only here, at the database's edge, like a query's placeholders and the values
// bound to them: the rest of the app sees only the file's form. A stored value is read by putting
// the names back and checking the result against the file's own schema, so there are no rules of
// a stored value's own to keep in step with the file's, and stored text is never trusted alone.
//
// The swap knows a value only by its reads. In the file's schema no other piece has a read's keys,
// so functions, maths, "first that's set" and shadows pass through untouched, and a new kind of
// piece needs no change here.
import type { BatchItem } from 'drizzle-orm/batch'
import { z } from 'zod'
import { type Db, insertsOf } from '../db.js'
import {
	settingPartReads,
	settingSpecPartReads,
	settingTokenReads,
	themeSettings,
} from '../schemas/theme.js'
import {
	type ThemeTokenValue,
	type ThemeValue,
	themeClearableValue,
	themeTokenValue,
	themeValue,
} from './themeFile.js'

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

// ─── Reads ───────────────────────────────────────────────────────────────
// In the file a read names what it reads; stored, it holds a number. A parent's part is stored as
// a part like the theme's own: the part's row says whose it is.

const READ_KEYS = ['part', 'parentPart', 'token', 'specPart'] as const
type ReadKey = (typeof READ_KEYS)[number]
interface Read {
	key: ReadKey
	of: string | number
	// A token read's one role of a composite token (`color`).
	role?: string
}

const isReadKey = (key: string): key is ReadKey => READ_KEYS.some((read) => read === key)

function readIn(piece: object): Read | undefined {
	const fields = new Map<string, unknown>(Object.entries(piece))
	const key = [...fields.keys()].find(isReadKey)
	if (key === undefined) return undefined
	const of = fields.get(key)
	if (typeof of !== 'string' && typeof of !== 'number') return undefined
	if (fields.size === 1) return { key, of }
	const role = fields.get('role')
	if (key === 'token' && fields.size === 2 && typeof role === 'string') return { key, of, role }
	return undefined
}

// The value with each read swapped, in the order a read first appears.
function swapReads(at: unknown, swap: (read: Read) => Json): Json {
	if (at === null || typeof at === 'boolean' || typeof at === 'number' || typeof at === 'string')
		return at
	if (Array.isArray(at)) return at.map((item: unknown) => swapReads(item, swap))
	if (typeof at !== 'object') throw new Error(`A value holds ${typeof at}, which JSON can't`)
	const read = readIn(at)
	if (read) return swap(read)
	return Object.fromEntries(
		Object.entries(at).map(([key, inner]: [string, unknown]) => [key, swapReads(inner, swap)]),
	)
}

// ─── Storing ─────────────────────────────────────────────────────────────

export type SettingValue = ThemeValue | ThemeTokenValue | null

// A part read's part id: the setting's theme's own part, or its parent's. Undefined: no such part.
export type FindPart = (whose: 'own' | 'parent', name: string) => string | undefined

export interface StoredValue {
	value: string
	partReads: { number: number; partId: string }[]
	tokenReads: { number: number; tokenName: string }[]
	specPartReads: { number: number; specPart: string }[]
}

// The number of what a value reads, counted within its kind from 1 in the order each first
// appears; the same thing read again keeps its number, so a value has one stored form.
function numbering() {
	const numbers = new Map<string, number>()
	return {
		numberOf(of: string): number {
			const known = numbers.get(of)
			if (known !== undefined) return known
			numbers.set(of, numbers.size + 1)
			return numbers.size
		},
		rows: () => [...numbers].map(([of, number]) => ({ of, number })),
	}
}

export function toStoredValue(value: SettingValue, findPart: FindPart): StoredValue {
	const parts = numbering()
	const tokens = numbering()
	const specPartsRead = numbering()
	const stored = swapReads(value, ({ key, of, role }): Json => {
		if (typeof of !== 'string')
			throw new Error(`A theme file's ${key} read names it: got ${of}`)
		switch (key) {
			case 'part':
			case 'parentPart': {
				const whose = key === 'part' ? 'own' : 'parent'
				const partId = findPart(whose, of)
				if (partId === undefined)
					throw new Error(
						`The value reads the ${whose === 'own' ? "theme's" : "parent's"} part ${of}, which it hasn't`,
					)
				return { part: parts.numberOf(partId) }
			}
			case 'token':
				return role === undefined
					? { token: tokens.numberOf(of) }
					: { token: tokens.numberOf(of), role }
			case 'specPart':
				return { specPart: specPartsRead.numberOf(of) }
		}
	})
	return {
		value: JSON.stringify(stored),
		partReads: parts.rows().map(({ of, number }) => ({ number, partId: of })),
		tokenReads: tokens.rows().map(({ of, number }) => ({ number, tokenName: of })),
		specPartReads: specPartsRead.rows().map(({ of, number }) => ({ number, specPart: of })),
	}
}

export type NewThemeSetting = Omit<typeof themeSettings.$inferInsert, 'value'>

// New settings and their reads, for the caller's batch: a value is never written without them, and
// a theme's install is one batch with everything else it writes. Grouped by table, as a batch's
// size is limited by its statements.
export function settingInserts(
	db: Db,
	settings: readonly { setting: NewThemeSetting; stored: StoredValue }[],
): BatchItem<'sqlite'>[] {
	const readsOf = <Read>(reads: (stored: StoredValue) => readonly Read[]) =>
		settings.flatMap(({ setting, stored }) =>
			reads(stored).map((read) => ({ settingId: setting.id, ...read })),
		)
	return [
		...insertsOf(
			db,
			themeSettings,
			settings.map(({ setting, stored }) => ({ ...setting, value: stored.value })),
		),
		...insertsOf(
			db,
			settingPartReads,
			readsOf(({ partReads }) => partReads),
		),
		...insertsOf(
			db,
			settingTokenReads,
			readsOf(({ tokenReads }) => tokenReads),
		),
		...insertsOf(
			db,
			settingSpecPartReads,
			readsOf(({ specPartReads }) => specPartReads),
		),
	]
}

// ─── Reading back ────────────────────────────────────────────────────────

// What each number in one setting's value reads, from its read rows.
export interface ValueReads {
	parts: ReadonlyMap<number, { id: string; name: string; whose: 'own' | 'parent' }>
	tokens: ReadonlyMap<number, string>
	specParts: ReadonlyMap<number, string>
}

// Read rows as the read tables hold them, for any number of settings; each part read with the
// part it reads.
export interface SettingReadRows {
	partReads: readonly {
		settingId: string
		number: number
		partId: string
		partName: string
		partThemeId: string
	}[]
	tokenReads: readonly { settingId: string; number: number; tokenName: string }[]
	specPartReads: readonly { settingId: string; number: number; specPart: string }[]
}

// What each setting's numbers read. A part read is the setting's theme's own part, or its
// parent's.
export function readsOfSettings(
	rows: SettingReadRows,
): (setting: { id: string; themeId: string }) => ValueReads {
	const partReads = Map.groupBy(rows.partReads, ({ settingId }) => settingId)
	const tokenReads = Map.groupBy(rows.tokenReads, ({ settingId }) => settingId)
	const specPartReads = Map.groupBy(rows.specPartReads, ({ settingId }) => settingId)
	return ({ id, themeId }) => ({
		parts: new Map(
			(partReads.get(id) ?? []).map(({ number, partId, partName, partThemeId }) => [
				number,
				{ id: partId, name: partName, whose: partThemeId === themeId ? 'own' : 'parent' },
			]),
		),
		tokens: new Map(
			(tokenReads.get(id) ?? []).map(({ number, tokenName }) => [number, tokenName]),
		),
		specParts: new Map(
			(specPartReads.get(id) ?? []).map(({ number, specPart }) => [number, specPart]),
		),
	})
}

// What a setting's value is checked against: the file's own schema for that target and scope.
export const schemaOfSetting = (setting: {
	ruleId: string | null
	tokenName: string | null
	partId: string | null
	specPart: string | null
}) =>
	setting.tokenName !== null
		? themeTokenValue
		: setting.ruleId !== null && (setting.partId !== null || setting.specPart !== null)
			? themeClearableValue
			: themeValue

// The value in the file's form, checked by the file's schema for what the setting gives a value
// (`schemaOfSetting`).
export function fromStoredValue<Schema extends z.ZodType>(
	schema: Schema,
	stored: string,
	reads: ValueReads,
): z.output<Schema> {
	const parsed: unknown = JSON.parse(stored)
	const named = swapReads(parsed, ({ key, of, role }): Json => {
		if (typeof of !== 'number')
			throw new Error(`A stored ${key} read holds a number: got ${of}`)
		const missing = () =>
			new Error(`The stored value reads ${key} ${of}, which has no read row`)
		switch (key) {
			case 'part': {
				const part = reads.parts.get(of)
				if (!part) throw missing()
				return part.whose === 'own' ? { part: part.name } : { parentPart: part.name }
			}
			case 'token': {
				const token = reads.tokens.get(of)
				if (token === undefined) throw missing()
				return role === undefined ? { token } : { token, role }
			}
			case 'specPart': {
				const specPart = reads.specParts.get(of)
				if (specPart === undefined) throw missing()
				return { specPart }
			}
			case 'parentPart':
				throw new Error(
					'A stored value holds a parent part read, which is stored as a part',
				)
		}
	})
	const checked = schema.safeParse(named)
	if (!checked.success)
		throw new Error(
			`A stored value isn't a theme file's value:\n${z.prettifyError(checked.error)}`,
		)
	return checked.data
}
