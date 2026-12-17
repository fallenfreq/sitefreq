// The one check of what the theme tables store (T-185's "Limits and checks the app holds"). Each
// part of it makes the stored thing again with the one function that writes it and compares:
//   - a setting's value is read back into the theme file's form (each number's name from its read
//     row, the result checked by the file's own schema) and written again by the one writer; it
//     must come out as stored, read rows included. So a number with no read row, a read row the
//     value doesn't read, numbers out of their one order and a value the file's schema refuses
//     all show, with no rule stated twice;
//   - a shape's key is made again from its columns and classes.
// The database's own keys hold the rest (a read row's setting, a class row's rule).
import type { Db } from '../db.js'
import {
	parts,
	settingPartReads,
	settingSpecPartReads,
	settingTokenReads,
	themeRuleClasses,
	themeRules,
	themeSettings,
} from '../schemas/theme.js'
import { shapeKey } from './shapeKey.js'
import { type StoredValue, fromStoredValue, toStoredValue } from './storedValue.js'
import { themeTokenValue, themeValue } from './themeFile.js'

type Setting = typeof themeSettings.$inferSelect

function groupBy<Row, Key>(rows: readonly Row[], keyOf: (row: Row) => Key): Map<Key, Row[]> {
	const groups = new Map<Key, Row[]>()
	for (const row of rows) {
		const group = groups.get(keyOf(row))
		if (group) group.push(row)
		else groups.set(keyOf(row), [row])
	}
	return groups
}

// What a setting's value is checked against: its target's schema, as the theme file holds it.
const schemaFor = (setting: Setting) =>
	setting.tokenName !== null
		? themeTokenValue
		: setting.partId !== null
			? themeValue.nullable()
			: themeValue

const byNumber = (a: { number: number }, b: { number: number }) => a.number - b.number

// The value and its reads, as comparable text.
const asText = (stored: StoredValue) =>
	JSON.stringify({
		value: stored.value,
		partReads: [...stored.partReads].sort(byNumber),
		tokenReads: [...stored.tokenReads].sort(byNumber),
		specPartReads: [...stored.specPartReads].sort(byNumber),
	})

// What's wrong, each fault naming its setting or rule; none: all is well.
export async function storedThemeFaults(db: Db): Promise<string[]> {
	const [settings, partReads, tokenReads, specPartReads, partsRead, rules, ruleClasses] =
		await db.batch([
			db.select().from(themeSettings),
			db.select().from(settingPartReads),
			db.select().from(settingTokenReads),
			db.select().from(settingSpecPartReads),
			db.select({ id: parts.id, themeId: parts.themeId, name: parts.name }).from(parts),
			db.select().from(themeRules),
			db.select().from(themeRuleClasses),
		])
	const faults: string[] = []

	// ─── Values and their reads ──────────────────────────────────────────
	const partById = new Map(partsRead.map((part) => [part.id, part]))
	const partReadsOf = groupBy(partReads, ({ settingId }) => settingId)
	const tokenReadsOf = groupBy(tokenReads, ({ settingId }) => settingId)
	const specPartReadsOf = groupBy(specPartReads, ({ settingId }) => settingId)
	for (const setting of settings) {
		const stored: StoredValue = {
			value: setting.value,
			partReads: (partReadsOf.get(setting.id) ?? []).map(({ number, partId }) => ({
				number,
				partId,
			})),
			tokenReads: (tokenReadsOf.get(setting.id) ?? []).map(({ number, tokenName }) => ({
				number,
				tokenName,
			})),
			specPartReads: (specPartReadsOf.get(setting.id) ?? []).map(({ number, specPart }) => ({
				number,
				specPart,
			})),
		}
		// Whose each part read is: the setting's theme's own, or its parent's.
		const partReadNames = stored.partReads.flatMap(({ number, partId }) => {
			const part = partById.get(partId)
			if (part === undefined) return []
			const whose: 'own' | 'parent' = part.themeId === setting.themeId ? 'own' : 'parent'
			return [{ number, partId, name: part.name, whose }]
		})
		try {
			const value = fromStoredValue(schemaFor(setting), stored.value, {
				parts: new Map(
					partReadNames.map(({ number, name, whose }) => [number, { name, whose }]),
				),
				tokens: new Map(
					stored.tokenReads.map(({ number, tokenName }) => [number, tokenName]),
				),
				specParts: new Map(
					stored.specPartReads.map(({ number, specPart }) => [number, specPart]),
				),
			})
			const again = toStoredValue(
				value,
				(whose, name) =>
					partReadNames.find((read) => read.whose === whose && read.name === name)
						?.partId,
			)
			if (asText(again) !== asText(stored))
				faults.push(
					`Setting ${setting.id}: stored as ${asText(stored)}, but written again it is ${asText(again)}.`,
				)
		} catch (error) {
			const why = error instanceof Error ? error.message : String(error)
			faults.push(`Setting ${setting.id}: its value can't be read back (${why}).`)
		}
	}

	// ─── Shapes ──────────────────────────────────────────────────────────
	const classesOf = groupBy(ruleClasses, ({ ruleId }) => ruleId)
	for (const rule of rules) {
		const classes = classesOf.get(rule.id) ?? []
		const made = shapeKey({
			element: rule.element,
			decoration: rule.decoration,
			keyboardFocus: rule.keyboardFocus,
			relation: rule.relation,
			styled: classes
				.filter(({ wornBy }) => wornBy === 'styled')
				.map(({ className }) => className),
			related: classes
				.filter(({ wornBy }) => wornBy === 'related')
				.map(({ className }) => className),
		})
		if (made !== rule.shapeKey)
			faults.push(
				`Rule ${rule.id}: its shape key is ${rule.shapeKey}, but its columns and classes make ${made}.`,
			)
	}
	return faults
}
