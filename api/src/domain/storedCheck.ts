// The one check of what the theme tables store (T-185's "Limits and checks the app holds"). Each
// part of it makes the stored thing again with the one function that writes it and compares:
//   - a setting's value is read back into the theme file's form (each number's name from its read
//     row, the result checked by the file's own schema, by its shape) and written again by the one
//     writer; it must come out as stored, read rows included. So a number with no read row, a read
//     row the value doesn't read, numbers out of their one order and a value of the wrong shape all
//     show, with no rule stated twice. A name this release hasn't isn't damage: a build keeps or
//     leaves it out, with a warning (T-206);
//   - a shape's key is made again from its columns and classes.
// And it holds three rules that span tables no key can join (T-224):
//   - a release says which of its parent's releases it works with just when its theme has a parent;
//   - an own link is to its own release's row: a part read's part, and the setting an own made
//     property's shape joins (read and join rows have no release column);
//   - a shape joins a property once, across the own and the parent's join tables.
// The database's own keys hold the rest (a read row's setting, a class row's rule). It reads the
// rows as every reader does (themeRead.ts).
import type { Db } from '../db.js'
import { themeReleases } from '../schemas/theme.js'
import { shapeKey } from './shapeKey.js'
import {
	type StoredValue,
	type ValueReads,
	readStoredValue,
	readsOfSettings,
	schemaOfSetting,
	toStoredValue,
} from './storedValue.js'
import { readThemeRows } from './themeRead.js'

const byNumber = (a: { number: number }, b: { number: number }) => a.number - b.number

// The value and its read rows, as comparable text.
const asText = (stored: StoredValue) =>
	JSON.stringify({
		value: stored.value,
		partReads: [...stored.partReads].sort(byNumber),
		parentPartReads: [...stored.parentPartReads].sort(byNumber),
		tokenReads: [...stored.tokenReads].sort(byNumber),
		specPartReads: [...stored.specPartReads].sort(byNumber),
	})

// A setting's value with the read rows it has.
const storedWith = (value: string, reads: ValueReads): StoredValue => ({
	value,
	partReads: [...reads.parts].map(([number, { id }]) => ({ number, partId: id })),
	parentPartReads: [...reads.parentParts].map(([number, partName]) => ({ number, partName })),
	tokenReads: [...reads.tokens].map(([number, tokenName]) => ({ number, tokenName })),
	specPartReads: [...reads.specParts].map(([number, specPart]) => ({ number, specPart })),
})

// What's wrong, each fault naming its setting, rule or release; none: all is well.
export async function storedThemeFaults(db: Db): Promise<string[]> {
	const releases = await db.select({ id: themeReleases.id }).from(themeReleases)
	const rows = await readThemeRows(
		db,
		releases.map(({ id }) => id),
	)
	const faults: string[] = []

	// ─── Values and their reads ──────────────────────────────────────────
	const readsOf = readsOfSettings(rows)
	for (const setting of rows.settingRows) {
		const reads = readsOf(setting)
		const stored = storedWith(setting.value, reads)
		const read = readStoredValue(schemaOfSetting(setting), setting.value, reads)
		if ('fault' in read) {
			faults.push(`Setting ${setting.id}: its value can't be read back (${read.fault}).`)
			continue
		}
		const again = toStoredValue(read.value, (whose, name) =>
			whose === 'own'
				? [...reads.parts.values()].find((part) => part.name === name)?.id
				: name,
		)
		if (asText(again) !== asText(stored))
			faults.push(
				`Setting ${setting.id}: stored as ${asText(stored)}, but written again it is ${asText(again)}.`,
			)
	}

	// ─── A parent and its versions ───────────────────────────────────────
	const parentOf = new Map(rows.themeRows.map(({ id, parentThemeId }) => [id, parentThemeId]))
	for (const { id, themeId, parentVersions } of rows.releaseRows) {
		const hasParent = (parentOf.get(themeId) ?? null) !== null
		if (hasParent !== (parentVersions !== null))
			faults.push(
				hasParent
					? `Release ${id}: its theme has a parent, but it names no versions of it.`
					: `Release ${id}: it names a parent's versions, but its theme has no parent.`,
			)
	}

	// ─── Own links within a release ──────────────────────────────────────
	const releaseOfPart = new Map(rows.partRows.map(({ id, releaseId }) => [id, releaseId]))
	const releaseOfSetting = new Map(rows.settingRows.map(({ id, releaseId }) => [id, releaseId]))
	const releaseOfRule = new Map(rows.ruleRows.map(({ id, releaseId }) => [id, releaseId]))
	for (const { settingId, number, partId } of rows.partReads)
		if (releaseOfPart.get(partId) !== releaseOfSetting.get(settingId))
			faults.push(
				`Setting ${settingId}: its read ${number} is of the part ${partId}, another release's.`,
			)
	for (const { settingId, ruleId, property } of rows.madeRows)
		if (releaseOfSetting.get(settingId) !== releaseOfRule.get(ruleId))
			faults.push(
				`Rule ${ruleId}: it joins ${property} made by the setting ${settingId}, another release's.`,
			)
	const ownJoins = new Set(
		rows.madeRows.map(({ ruleId, property }) => JSON.stringify([ruleId, property])),
	)
	for (const { ruleId, property } of rows.parentMadeRows)
		if (ownJoins.has(JSON.stringify([ruleId, property])))
			faults.push(`Rule ${ruleId}: it joins ${property} both as its own and as its parent's.`)

	// ─── Shapes ──────────────────────────────────────────────────────────
	const classesOf = Map.groupBy(rows.classRows, ({ ruleId }) => ruleId)
	for (const rule of rows.ruleRows) {
		const classes = classesOf.get(rule.id) ?? []
		const made = shapeKey({
			element: rule.element,
			decoration: rule.decoration,
			keyboardFocus: rule.keyboardFocus,
			inAnyState: rule.inAnyState,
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
