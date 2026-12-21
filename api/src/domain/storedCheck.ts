// The one check of what the theme tables store (T-185's "Limits and checks the app holds"). Each
// part of it makes the stored thing again with the one function that writes it and compares:
//   - a setting's value is read back into the theme file's form (each number's name from its read
//     row, the result checked by the file's own schema, by its shape) and written again by the one
//     writer; it must come out as stored, read rows included. So a number with no read row, a read
//     row the value doesn't read, numbers out of their one order and a value of the wrong shape all
//     show, with no rule stated twice. A name this release hasn't isn't damage: a build keeps or
//     leaves it out, with a warning (T-206);
//   - a shape's key is made again from its columns and classes.
// The database's own keys hold the rest (a read row's setting, a class row's rule).
import { eq } from 'drizzle-orm'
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
import {
	type StoredValue,
	type ValueReads,
	readStoredValue,
	readsOfSettings,
	schemaOfSetting,
	toStoredValue,
} from './storedValue.js'

const byNumber = (a: { number: number }, b: { number: number }) => a.number - b.number

// The value and its read rows, as comparable text.
const asText = (stored: StoredValue) =>
	JSON.stringify({
		value: stored.value,
		partReads: [...stored.partReads].sort(byNumber),
		tokenReads: [...stored.tokenReads].sort(byNumber),
		specPartReads: [...stored.specPartReads].sort(byNumber),
	})

// A setting's value with the read rows it has.
const storedWith = (value: string, reads: ValueReads): StoredValue => ({
	value,
	partReads: [...reads.parts].map(([number, { id }]) => ({ number, partId: id })),
	tokenReads: [...reads.tokens].map(([number, tokenName]) => ({ number, tokenName })),
	specPartReads: [...reads.specParts].map(([number, specPart]) => ({ number, specPart })),
})

// What's wrong, each fault naming its setting or rule; none: all is well.
export async function storedThemeFaults(db: Db): Promise<string[]> {
	const [settings, partReads, tokenReads, specPartReads, rules, ruleClasses] = await db.batch([
		db.select().from(themeSettings),
		db
			.select({
				settingId: settingPartReads.settingId,
				number: settingPartReads.number,
				partId: settingPartReads.partId,
				partName: parts.name,
				partThemeId: parts.themeId,
			})
			.from(settingPartReads)
			.innerJoin(parts, eq(parts.id, settingPartReads.partId)),
		db.select().from(settingTokenReads),
		db.select().from(settingSpecPartReads),
		db.select().from(themeRules),
		db.select().from(themeRuleClasses),
	])
	const faults: string[] = []

	// ─── Values and their reads ──────────────────────────────────────────
	const readsOf = readsOfSettings({ partReads, tokenReads, specPartReads })
	for (const setting of settings) {
		const reads = readsOf(setting)
		const stored = storedWith(setting.value, reads)
		const read = readStoredValue(schemaOfSetting(setting), setting.value, reads)
		if ('fault' in read) {
			faults.push(`Setting ${setting.id}: its value can't be read back (${read.fault}).`)
			continue
		}
		const again = toStoredValue(
			read.value,
			(whose, name) =>
				[...reads.parts.values()].find((part) => part.whose === whose && part.name === name)
					?.id,
		)
		if (asText(again) !== asText(stored))
			faults.push(
				`Setting ${setting.id}: stored as ${asText(stored)}, but written again it is ${asText(again)}.`,
			)
	}

	// ─── Shapes ──────────────────────────────────────────────────────────
	const classesOf = Map.groupBy(ruleClasses, ({ ruleId }) => ruleId)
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
