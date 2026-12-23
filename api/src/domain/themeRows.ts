// A release's rows in T-185's tables, as plain rows: the one shape the build reads, whether they
// were read from the database (themeRead.ts) or made from a file here, without one (T-180's "The
// one reading"). They hold only what a theme file is made from, so no hash or stamps.
//
// Plain code, so an admin's browser runs it too. What can't become rows throws; the install's checks
// come before it (T-180).
import type {
	madePropertyShapes,
	parentMadePropertyShapes,
	parts,
	settingParentPartReads,
	settingPartReads,
	settingSpecPartReads,
	settingTokenReads,
	themeReleases,
	themeRuleClasses,
	themeRules,
	themeSettings,
	themes,
} from '../schemas/theme.js'
import { shapeKey, shapeOfRule } from './shapeKey.js'
import { type FindPart, type SettingValue, toStoredValue } from './storedValue.js'
import type { ThemeFile } from './themeFile.js'

/** The rows of some releases, and of their themes: everything their theme files are made from. */
export interface ThemeRows {
	themeRows: Omit<typeof themes.$inferSelect, 'createdAt'>[]
	releaseRows: Omit<typeof themeReleases.$inferSelect, 'fileHash' | 'createdAt'>[]
	partRows: (typeof parts.$inferSelect)[]
	ruleRows: (typeof themeRules.$inferSelect)[]
	classRows: (typeof themeRuleClasses.$inferSelect)[]
	settingRows: (typeof themeSettings.$inferSelect)[]
	madeRows: (typeof madePropertyShapes.$inferSelect)[]
	parentMadeRows: (typeof parentMadePropertyShapes.$inferSelect)[]
	partReads: (typeof settingPartReads.$inferSelect)[]
	parentPartReads: (typeof settingParentPartReads.$inferSelect)[]
	tokenReads: (typeof settingTokenReads.$inferSelect)[]
	specPartReads: (typeof settingSpecPartReads.$inferSelect)[]
}

type SettingRow = typeof themeSettings.$inferSelect
type Target = Pick<SettingRow, 'tokenName' | 'specPart' | 'partId' | 'parentPart' | 'property'>
const NO_TARGET: Target = {
	tokenName: null,
	specPart: null,
	partId: null,
	parentPart: null,
	property: null,
}

// A map's entries. A partial map's type allows an absent value, which a parsed file never holds.
function entriesOf<Value>(map: Partial<Record<string, Value>> | undefined): [string, Value][] {
	return Object.entries(map ?? {}).flatMap(([key, value]) =>
		value === undefined ? [] : [[key, value]],
	)
}

/** A theme file's release as rows, each with a new id. Names become ids, but a parent's parts and
 * made properties, which stay names. */
export function themeRowsOf(file: ThemeFile): ThemeRows {
	const releaseId = crypto.randomUUID()
	const rows: ThemeRows = {
		themeRows: [{ id: file.id, author: file.author ?? null }],
		releaseRows: [
			{
				id: releaseId,
				themeId: file.id,
				version: file.version,
				name: file.name,
				activationClass: file.class ?? null,
				parentThemeId: file.parent?.id ?? null,
				parentVersions: file.parent?.versions ?? null,
				sitefreqRange: file.engines.sitefreq,
				note: file.note ?? null,
			},
		],
		partRows: [],
		ruleRows: [],
		classRows: [],
		settingRows: [],
		madeRows: [],
		parentMadeRows: [],
		partReads: [],
		parentPartReads: [],
		tokenReads: [],
		specPartReads: [],
	}

	const ownParts = Object.entries(file.parts ?? {}).map(([name, part]) => ({
		id: crypto.randomUUID(),
		name,
		part,
	}))
	const ownPartIds = new Map(ownParts.map(({ id, name }) => [name, id]))
	// A parent's part is stored by its name; a main theme has none to read.
	const findPart: FindPart = (whose, name) =>
		whose === 'own' ? ownPartIds.get(name) : file.parent && name
	const partTarget = (whose: 'own' | 'parent', name: string): Partial<Target> => {
		const found = findPart(whose, name)
		if (found === undefined)
			throw new Error(
				`${file.name} sets the ${whose === 'own' ? '' : "parent's "}part ${name}, which it hasn't`,
			)
		return whose === 'own' ? { partId: found } : { parentPart: found }
	}

	const setting = (
		target: Partial<Target>,
		given: { value: SettingValue; note?: string | undefined },
		ruleId: string | null = null,
	): string => {
		const id = crypto.randomUUID()
		const stored = toStoredValue(given.value, findPart)
		rows.settingRows.push({
			id,
			releaseId,
			ruleId,
			...NO_TARGET,
			...target,
			value: stored.value,
			note: given.note ?? null,
		})
		const readsOf = <Read>(reads: readonly Read[]) =>
			reads.map((read) => ({ settingId: id, ...read }))
		rows.partReads.push(...readsOf(stored.partReads))
		rows.parentPartReads.push(...readsOf(stored.parentPartReads))
		rows.tokenReads.push(...readsOf(stored.tokenReads))
		rows.specPartReads.push(...readsOf(stored.specPartReads))
		return id
	}

	// ─── For the whole theme ─────────────────────────────────────────────
	for (const [tokenName, given] of entriesOf(file.tokens)) setting({ tokenName }, given)
	for (const { id, name, part } of ownParts) {
		rows.partRows.push({
			id,
			releaseId,
			name,
			label: part.label,
			valueType: part.type,
			passesDown: part.passesDown ?? false,
			workedOut: part.formula !== undefined,
			note: part.note ?? null,
		})
		const value = part.formula ?? part.default
		if (value !== undefined) setting({ partId: id }, { value })
	}
	for (const [name, given] of entriesOf(file.parentParts))
		setting(partTarget('parent', name), given)
	const madeSettingIds = new Map<string, string>()
	for (const [property, given] of entriesOf(file.madeProperties))
		madeSettingIds.set(property, setting({ property }, given))

	// ─── Rules: shapes and what each sets ────────────────────────────────
	const shapeKeys = new Set<string>()
	for (const rule of file.rules ?? []) {
		const ruleId = crypto.randomUUID()
		const shape = shapeOfRule(rule)
		const key = shapeKey(shape)
		if (shapeKeys.has(key)) throw new Error(`${file.name} has the rule ${key} twice`)
		shapeKeys.add(key)
		rows.ruleRows.push({
			id: ruleId,
			releaseId,
			element: shape.element,
			decoration: shape.decoration,
			keyboardFocus: shape.keyboardFocus,
			relation: shape.relation,
			shapeKey: key,
			note: rule.note ?? null,
		})
		for (const className of shape.styled)
			rows.classRows.push({ ruleId, wornBy: 'styled', className })
		for (const className of shape.related)
			rows.classRows.push({ ruleId, wornBy: 'related', className })

		for (const [name, given] of entriesOf(rule.parts))
			setting(partTarget('own', name), given, ruleId)
		for (const [name, given] of entriesOf(rule.parentParts))
			setting(partTarget('parent', name), given, ruleId)
		for (const [specPart, given] of entriesOf(rule.specParts))
			setting({ specPart }, given, ruleId)
		for (const [property, given] of entriesOf(rule.properties))
			setting({ property }, given, ruleId)
		// A property the theme makes joins its own setting; one it doesn't, its parent's by name.
		for (const property of rule.makes ?? []) {
			const settingId = madeSettingIds.get(property)
			if (settingId !== undefined) rows.madeRows.push({ settingId, property, ruleId })
			else if (file.parent) rows.parentMadeRows.push({ ruleId, property })
			else
				throw new Error(
					`A rule of ${file.name}'s makes ${property}, which it doesn't make and it has no parent`,
				)
		}
	}
	return rows
}
