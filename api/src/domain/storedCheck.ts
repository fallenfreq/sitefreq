// The one check of what the theme tables store (T-185's "Limits and checks the app holds"): every
// number in a setting's value has its read row, every read row is read, numbers run from 1 in the
// order each first appears; and each shape's key is made again from its columns and classes and
// matches. The database can't hold these, as they look inside a value or across a set of rows.
// Pure over the rows, so the same check runs on the tests' database and on live's
// (scripts/checkThemes.mjs).
import type { Db } from '../db.js'
import {
	settingPartReads,
	settingSpecPartReads,
	settingTokenReads,
	themeRuleClasses,
	themeRules,
	themeSettings,
} from '../schemas/theme.js'
import { shapeKey } from './shapeKey.js'
import { numbersInStoredValue } from './storedValue.js'

// A read row as the check needs it; the three read tables share these columns.
type ReadRow = Pick<typeof settingPartReads.$inferSelect, 'settingId' | 'number'>

export interface StoredThemeRows {
	settings: readonly Pick<typeof themeSettings.$inferSelect, 'id' | 'value'>[]
	partReads: readonly ReadRow[]
	tokenReads: readonly ReadRow[]
	specPartReads: readonly ReadRow[]
	rules: readonly Pick<
		typeof themeRules.$inferSelect,
		'id' | 'element' | 'decoration' | 'keyboardFocus' | 'relation' | 'shapeKey'
	>[]
	ruleClasses: readonly (typeof themeRuleClasses.$inferSelect)[]
}

type ValueNumbers = ReturnType<typeof numbersInStoredValue>

interface ReadKind {
	name: string
	rows: readonly ReadRow[]
	numbersIn: (numbers: ValueNumbers) => readonly number[]
}

function groupBy<Row, Key>(rows: readonly Row[], keyOf: (row: Row) => Key): Map<Key, Row[]> {
	const groups = new Map<Key, Row[]>()
	for (const row of rows) {
		const group = groups.get(keyOf(row))
		if (group) group.push(row)
		else groups.set(keyOf(row), [row])
	}
	return groups
}

// What's wrong, each fault naming its setting or rule; none: all is well.
export function storedThemeFaults(rows: StoredThemeRows): string[] {
	const faults: string[] = []
	const readKinds: ReadKind[] = [
		{ name: 'part', rows: rows.partReads, numbersIn: ({ parts }) => parts },
		{ name: 'token', rows: rows.tokenReads, numbersIn: ({ tokens }) => tokens },
		{ name: 'spec part', rows: rows.specPartReads, numbersIn: ({ specParts }) => specParts },
	]

	// ─── Values and their reads ──────────────────────────────────────────
	const settingIds = new Set(rows.settings.map(({ id }) => id))
	for (const { name, rows: readRows } of readKinds)
		for (const { settingId, number } of readRows)
			if (!settingIds.has(settingId))
				faults.push(
					`The ${name} read row ${number} is for setting ${settingId}, which isn't there.`,
				)

	const readsBySetting = readKinds.map(({ rows: readRows }) =>
		groupBy(readRows, ({ settingId }) => settingId),
	)
	for (const { id, value } of rows.settings) {
		let numbers: ValueNumbers
		try {
			numbers = numbersInStoredValue(value)
		} catch (error) {
			const why = error instanceof Error ? error.message : String(error)
			faults.push(`Setting ${id}: its value can't be read (${why}).`)
			continue
		}
		for (const [index, { name, numbersIn }] of readKinds.entries()) {
			// A repeat reuses its number, so the numbers in the order each first appears.
			const inValue = [...new Set(numbersIn(numbers))]
			const inOrder = inValue.map((_, place) => place + 1)
			if (inValue.some((number, place) => number !== inOrder[place]))
				faults.push(
					`Setting ${id}: its ${name} numbers, in the order each first appears, are ${inValue.join(', ')}, not ${inOrder.join(', ')}.`,
				)
			const rowNumbers = new Set(
				(readsBySetting[index]?.get(id) ?? []).map(({ number }) => number),
			)
			for (const number of inValue)
				if (!rowNumbers.has(number))
					faults.push(
						`Setting ${id}: its value reads ${name} ${number}, which has no read row.`,
					)
			for (const number of rowNumbers)
				if (!inValue.includes(number))
					faults.push(
						`Setting ${id}: its ${name} read row ${number} isn't read by its value.`,
					)
		}
	}

	// ─── Shapes ──────────────────────────────────────────────────────────
	const ruleIds = new Set(rows.rules.map(({ id }) => id))
	for (const { ruleId, wornBy, className } of rows.ruleClasses)
		if (!ruleIds.has(ruleId))
			faults.push(
				`The ${wornBy} class ${className} is for rule ${ruleId}, which isn't there.`,
			)

	const classesByRule = groupBy(rows.ruleClasses, ({ ruleId }) => ruleId)
	for (const rule of rows.rules) {
		const classes = classesByRule.get(rule.id) ?? []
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

// The check on a database's rows: only the columns it needs, in one batch.
export async function storedThemeFaultsIn(db: Db): Promise<string[]> {
	const [settings, partReads, tokenReads, specPartReads, rules, ruleClasses] = await db.batch([
		db.select({ id: themeSettings.id, value: themeSettings.value }).from(themeSettings),
		db
			.select({ settingId: settingPartReads.settingId, number: settingPartReads.number })
			.from(settingPartReads),
		db
			.select({ settingId: settingTokenReads.settingId, number: settingTokenReads.number })
			.from(settingTokenReads),
		db
			.select({
				settingId: settingSpecPartReads.settingId,
				number: settingSpecPartReads.number,
			})
			.from(settingSpecPartReads),
		db
			.select({
				id: themeRules.id,
				element: themeRules.element,
				decoration: themeRules.decoration,
				keyboardFocus: themeRules.keyboardFocus,
				relation: themeRules.relation,
				shapeKey: themeRules.shapeKey,
			})
			.from(themeRules),
		db.select().from(themeRuleClasses),
	])
	return storedThemeFaults({ settings, partReads, tokenReads, specPartReads, rules, ruleClasses })
}
