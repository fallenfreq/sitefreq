// A setting's value as the database stores it (T-185's "A stored value"): the theme file's form,
// with each read of a part, its parent's part, a token or a spec part swapped for a number whose
// row is in a read table.
// The swap happens only here, at the database's edge, like a query's placeholders and the values
// bound to them: the rest of the app sees only the file's form. A stored value is read by putting
// the names back and checking the result against the file's own schema, so there are no rules of
// a stored value's own to keep in step with the file's, and stored text is never trusted alone.
//
// The swap knows a value only by its reads. In the file's schema no other piece has a read's keys,
// so functions, maths, "first that's set" and shadows pass through untouched, and a new kind of
// piece needs no change here.
import { z } from 'zod'
import {
	type ThemeTokenValue,
	type ThemeValue,
	themeClearableValue,
	themeTokenValue,
	themeValue,
} from './themeFile.js'
import type { ThemeRows } from './themeRows.js'

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

// ─── Reads ───────────────────────────────────────────────────────────────
// In the file a read names what it reads; stored, it holds a number. A theme's own part is its
// part's row; its parent's, the part's name, as the child stays on whichever release of its parent
// is on (T-224).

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

// What a part read stores: the id of the release's own part, or the name of its parent's.
// Undefined: no such part, or no parent.
export type FindPart = (whose: 'own' | 'parent', name: string) => string | undefined

export interface StoredValue {
	value: string
	partReads: { number: number; partId: string }[]
	parentPartReads: { number: number; partName: string }[]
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
	const parentParts = numbering()
	const tokens = numbering()
	const specPartsRead = numbering()
	const stored = swapReads(value, ({ key, of, role }): Json => {
		if (typeof of !== 'string')
			throw new Error(`A theme file's ${key} read names it: got ${of}`)
		switch (key) {
			case 'part':
			case 'parentPart': {
				const whose = key === 'part' ? 'own' : 'parent'
				const found = findPart(whose, of)
				if (found === undefined)
					throw new Error(
						`The value reads the ${whose === 'own' ? "theme's" : "parent's"} part ${of}, which it hasn't`,
					)
				return whose === 'own'
					? { part: parts.numberOf(found) }
					: { parentPart: parentParts.numberOf(found) }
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
		parentPartReads: parentParts.rows().map(({ of, number }) => ({ number, partName: of })),
		tokenReads: tokens.rows().map(({ of, number }) => ({ number, tokenName: of })),
		specPartReads: specPartsRead.rows().map(({ of, number }) => ({ number, specPart: of })),
	}
}

// ─── Reading back ────────────────────────────────────────────────────────

// What each number in one setting's value reads, from its read rows: its release's own parts by
// their rows, its parent's by name.
export interface ValueReads {
	parts: ReadonlyMap<number, { id: string; name: string }>
	parentParts: ReadonlyMap<number, string>
	tokens: ReadonlyMap<number, string>
	specParts: ReadonlyMap<number, string>
}

/** The rows what a value reads is found in: the read tables', and the parts their part reads
 * read. */
export type SettingReadRows = Pick<
	ThemeRows,
	'partRows' | 'partReads' | 'parentPartReads' | 'tokenReads' | 'specPartReads'
>

// What each setting's numbers read. A part read whose part isn't among the rows has no name, so
// reads as missing.
export function readsOfSettings(rows: SettingReadRows): (setting: { id: string }) => ValueReads {
	const partNames = new Map(rows.partRows.map(({ id, name }) => [id, name]))
	const partReads = Map.groupBy(rows.partReads, ({ settingId }) => settingId)
	const parentPartReads = Map.groupBy(rows.parentPartReads, ({ settingId }) => settingId)
	const tokenReads = Map.groupBy(rows.tokenReads, ({ settingId }) => settingId)
	const specPartReads = Map.groupBy(rows.specPartReads, ({ settingId }) => settingId)
	return ({ id }) => ({
		parts: new Map(
			(partReads.get(id) ?? []).flatMap(({ number, partId }) => {
				const name = partNames.get(partId)
				return name === undefined ? [] : [[number, { id: partId, name }]]
			}),
		),
		parentParts: new Map(
			(parentPartReads.get(id) ?? []).map(({ number, partName }) => [number, partName]),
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
	parentPart: string | null
	specPart: string | null
}) =>
	setting.tokenName !== null
		? themeTokenValue
		: setting.ruleId !== null
			  && (setting.partId !== null
					|| setting.parentPart !== null
					|| setting.specPart !== null)
			? themeClearableValue
			: themeValue

// A stored value read back: the value in the file's form, or what's wrong with what's stored.
export type StoredValueRead<Value> = { value: Value } | { fault: string }

// What the stored value holds wrongly, apart from the file's schema's issues.
class StoredFault extends Error {}

// The value in the file's form, checked by its shape by the file's schema for what the setting
// gives a value (`schemaOfSetting`): its names are text, whether the release has them or not. A
// fault in what's stored is said, never thrown, so one damaged value is only that value.
export function readStoredValue<Schema extends z.ZodType>(
	schema: Schema,
	stored: string,
	reads: ValueReads,
): StoredValueRead<z.output<Schema>> {
	let named: Json
	try {
		named = swapReads(JSON.parse(stored), ({ key, of, role }): Json => {
			if (typeof of !== 'number')
				throw new StoredFault(`A stored ${key} read holds a number: got ${of}`)
			const missing = () =>
				new StoredFault(`The stored value reads ${key} ${of}, which has no read row`)
			switch (key) {
				case 'part': {
					const part = reads.parts.get(of)
					if (!part) throw missing()
					return { part: part.name }
				}
				case 'parentPart': {
					const partName = reads.parentParts.get(of)
					if (partName === undefined) throw missing()
					return { parentPart: partName }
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
			}
		})
	} catch (error) {
		if (error instanceof StoredFault || error instanceof SyntaxError)
			return { fault: error.message }
		throw error
	}
	const checked = schema.safeParse(named)
	return checked.success
		? { value: checked.data }
		: { fault: `It isn't a theme file's value:\n${z.prettifyError(checked.error)}` }
}
