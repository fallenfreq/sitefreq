// A theme file written into T-185's tables, as one batch: the theme, its parts, its shapes and
// their classes, its settings with their reads, and the shapes each made property is written on.
// Names become ids here; files never hold ids but the theme's own and its parent's.
//
// Only what the seed needs: the file's schema and the database's keys are its checks. Installing
// a theme from anyone, with every check before the batch (names that resolve, types, limits), is
// T-180's.
import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { type Db, insertsOf, writeTogether } from '../db.js'
import {
	madePropertyShapes,
	parts,
	settingPartReads,
	settingSpecPartReads,
	settingTokenReads,
	themeRuleClasses,
	themeRules,
	themeSettings,
	themes,
} from '../schemas/theme.js'
import { shapeKey, shapeOfRule } from './shapeKey.js'
import { type FindPart, type SettingValue, type StoredValue, toStoredValue } from './storedValue.js'
import type { ThemeFile } from './themeFile.js'

export type NewThemeSetting = Omit<typeof themeSettings.$inferInsert, 'value'>

// New settings and their reads, for the caller's batch: a value is never written without them, and
// a theme's install is one batch with everything else it writes. Grouped by table, as a batch's
// size is limited by its statements.
function settingInserts(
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

interface NewSetting {
	setting: NewThemeSetting
	stored: StoredValue
}
type Target = Pick<NewThemeSetting, 'tokenName' | 'specPart' | 'partId' | 'property'>

// A map's entries. A partial map's type allows an absent value, which a parsed file never holds.
function entriesOf<Value>(map: Partial<Record<string, Value>> | undefined): [string, Value][] {
	return Object.entries(map ?? {}).flatMap(([key, value]) =>
		value === undefined ? [] : [[key, value]],
	)
}

export async function loadThemeFile(db: Db, file: ThemeFile): Promise<void> {
	const themeId = file.id

	// What a child reads of its parent's: the parent's parts, and the properties it makes, which a
	// child's shape may join.
	const parent = file.parent
	const [parentParts, parentMade] = parent
		? await Promise.all([
				db
					.select({ id: parts.id, name: parts.name })
					.from(parts)
					.where(eq(parts.themeId, parent)),
				db
					.select({ id: themeSettings.id, property: themeSettings.property })
					.from(themeSettings)
					.where(
						and(
							eq(themeSettings.themeId, parent),
							isNull(themeSettings.ruleId),
							isNotNull(themeSettings.property),
						),
					),
			])
		: [[], []]
	const parentPartIds = new Map(parentParts.map(({ id, name }) => [name, id]))

	const ownPartIds = new Map(
		Object.keys(file.parts ?? {}).map((name) => [name, crypto.randomUUID()]),
	)
	const findPart: FindPart = (whose, name) =>
		(whose === 'own' ? ownPartIds : parentPartIds).get(name)
	const partIdOf = (whose: 'own' | 'parent', name: string): string => {
		const id = findPart(whose, name)
		if (id === undefined)
			throw new Error(
				`${file.name} sets the ${whose === 'own' ? '' : "parent's "}part ${name}, which it hasn't`,
			)
		return id
	}

	const settings: NewSetting[] = []
	const setting = (
		target: Target,
		given: { value: SettingValue; note?: string | undefined },
		ruleId: string | null = null,
	): string => {
		const id = crypto.randomUUID()
		settings.push({
			setting: { id, themeId, ruleId, ...target, note: given.note ?? null },
			stored: toStoredValue(given.value, findPart),
		})
		return id
	}

	// ─── For the whole theme ─────────────────────────────────────────────
	for (const [tokenName, given] of entriesOf(file.tokens)) setting({ tokenName }, given)
	for (const [name, part] of Object.entries(file.parts ?? {})) {
		const partId = partIdOf('own', name)
		const value = part.formula ?? part.default
		if (value !== undefined) setting({ partId }, { value })
	}
	for (const [name, given] of entriesOf(file.parentParts))
		setting({ partId: partIdOf('parent', name) }, given)
	const madeSettingIds = new Map(
		parentMade.flatMap(({ id, property }) => (property === null ? [] : [[property, id]])),
	)
	for (const [property, given] of entriesOf(file.madeProperties))
		madeSettingIds.set(property, setting({ property }, given))

	// ─── Rules: shapes and what each sets ────────────────────────────────
	const ruleRows: (typeof themeRules.$inferInsert)[] = []
	const classRows: (typeof themeRuleClasses.$inferInsert)[] = []
	const madeShapeRows: (typeof madePropertyShapes.$inferInsert)[] = []
	for (const rule of file.rules ?? []) {
		const ruleId = crypto.randomUUID()
		const shape = shapeOfRule(rule)
		ruleRows.push({
			id: ruleId,
			themeId,
			element: shape.element,
			decoration: shape.decoration,
			keyboardFocus: shape.keyboardFocus,
			relation: shape.relation,
			shapeKey: shapeKey(shape),
			note: rule.note ?? null,
		})
		for (const className of shape.styled)
			classRows.push({ ruleId, wornBy: 'styled', className })
		for (const className of shape.related)
			classRows.push({ ruleId, wornBy: 'related', className })

		for (const [name, given] of entriesOf(rule.parts))
			setting({ partId: partIdOf('own', name) }, given, ruleId)
		for (const [name, given] of entriesOf(rule.parentParts))
			setting({ partId: partIdOf('parent', name) }, given, ruleId)
		for (const [specPart, given] of entriesOf(rule.specParts))
			setting({ specPart }, given, ruleId)
		for (const [property, given] of entriesOf(rule.properties))
			setting({ property }, given, ruleId)
		for (const property of rule.makes ?? []) {
			const settingId = madeSettingIds.get(property)
			if (settingId === undefined)
				throw new Error(`A rule of ${file.name}'s makes ${property}, which no theme makes`)
			madeShapeRows.push({ settingId, property, ruleId })
		}
	}

	// In the order the keys allow: what a row points at is written before it.
	await writeTogether(db, [
		db.insert(themes).values({
			id: themeId,
			name: file.name,
			activationClass: file.class ?? null,
			version: file.version,
			sitefreqRange: file.engines.sitefreq,
			parentThemeId: parent ?? null,
			note: file.note ?? null,
		}),
		...insertsOf(
			db,
			parts,
			Object.entries(file.parts ?? {}).map(([name, part]) => ({
				id: partIdOf('own', name),
				themeId,
				name,
				label: part.label,
				valueType: part.type,
				passesDown: part.passesDown ?? false,
				workedOut: part.formula !== undefined,
				note: part.note ?? null,
			})),
		),
		...insertsOf(db, themeRules, ruleRows),
		...insertsOf(db, themeRuleClasses, classRows),
		...settingInserts(db, settings),
		...insertsOf(db, madePropertyShapes, madeShapeRows),
	])
}
