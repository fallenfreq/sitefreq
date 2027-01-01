// A release's rows in T-185's tables, as plain rows: the one shape the build reads, whether they
// were read from the database (themeRead.ts) or made from a file here, without one (T-180's "The
// one reading"). They hold only what a theme file is made from, so no stamps.
//
// Plain code, so an admin's browser runs it too. What can't become rows is reported, every case of
// it, in a build's own words.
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
import type { Finding } from './buildWarnings.js'
import {
	SAME_ELEMENTS,
	defaultOrFormulaWords,
	madePropertyWords,
	ruleMakesWords,
	ruleSettingWords,
	themeWideWords,
	tokenWords,
} from './pieceWords.js'
import { LONGEST_SHAPE_KEY, ruleLabel, shapeKey, shapeOfRule } from './shapeKey.js'
import { type FindPart, type SettingValue, toStoredValue } from './storedValue.js'
import { type ThemeFile, tokenValueFindings } from './themeFile.js'
import type { SettingTarget } from './themePieces.js'

/** The rows of some releases, and of their themes: everything their theme files are made from. */
export interface ThemeRows {
	themeRows: Omit<typeof themes.$inferSelect, 'createdAt'>[]
	releaseRows: Omit<typeof themeReleases.$inferSelect, 'createdAt'>[]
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

/** A theme file's release as rows, each with a new id, or everything in it that can't become rows.
 * Names become ids, but a parent's parts and made properties, which stay names. */
export function themeRowsOf(file: ThemeFile): { rows: ThemeRows } | { findings: Finding[] } {
	const findings: Finding[] = []
	const report = (piece: string, cause: string) =>
		findings.push({ themeId: file.id, theme: file.name, piece, outcome: 'leftOut', cause })
	const releaseId = crypto.randomUUID()
	const rows: ThemeRows = {
		themeRows: [
			{ id: file.id, author: file.author ?? null, parentThemeId: file.parent?.id ?? null },
		],
		releaseRows: [
			{
				id: releaseId,
				themeId: file.id,
				version: file.version,
				name: file.name,
				activationClass: file.class ?? null,
				parentVersions: file.parent?.versions ?? null,
				sitefreqRange: file.engines.sitefreq,
				codeColors: file.codeColors ?? null,
				colorScheme: file.colorScheme,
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
	const partTarget = (
		whose: 'own' | 'parent',
		name: string,
		piece: string,
	): Partial<Target> | undefined => {
		const found = findPart(whose, name)
		if (found === undefined) {
			report(
				piece,
				whose === 'own'
					? `The theme has no part ${name}`
					: `The theme has no parent, so no parent's part ${name}`,
			)
			return undefined
		}
		return whose === 'own' ? { partId: found } : { parentPart: found }
	}

	// A setting's row and its reads', and its id; none when it can't become rows, or its target
	// couldn't.
	const setting = (
		piece: string,
		target: Partial<Target> | undefined,
		given: { value: SettingValue; note?: string | undefined },
		ruleId: string | null = null,
	): string | undefined => {
		const lacking = new Set<string>()
		for (const read of given.value === null ? [] : tokenValueFindings(given.value))
			if (read.found === 'partRead' && findPart(read.whose, read.name) === undefined)
				lacking.add(
					read.whose === 'own'
						? `It reads the theme's part ${read.name}, which it hasn't`
						: `It reads its parent's part ${read.name}, and the theme has no parent`,
				)
		for (const cause of lacking) report(piece, cause)
		if (target === undefined || lacking.size > 0) return undefined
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
	for (const [tokenName, given] of entriesOf(file.tokens))
		setting(tokenWords(tokenName), { tokenName }, given)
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
		if (value !== undefined)
			setting(
				defaultOrFormulaWords(name, part.formula !== undefined),
				{ partId: id },
				{ value },
			)
	}
	for (const [name, given] of entriesOf(file.parentParts)) {
		const piece = themeWideWords(name)
		setting(piece, partTarget('parent', name, piece), given)
	}
	const madeSettingIds = new Map<string, string>()
	for (const [property, given] of entriesOf(file.madeProperties)) {
		const id = setting(madePropertyWords(property), { property }, given)
		if (id !== undefined) madeSettingIds.set(property, id)
	}

	// ─── Rules: shapes and what each sets ────────────────────────────────
	const shapeKeys = new Set<string>()
	for (const rule of file.rules ?? []) {
		const ruleId = crypto.randomUUID()
		const shape = shapeOfRule(rule)
		const label = ruleLabel(shape)
		const key = shapeKey(shape)
		if (shapeKeys.has(key)) report(label, SAME_ELEMENTS)
		shapeKeys.add(key)
		if (key.length > LONGEST_SHAPE_KEY)
			report(
				label,
				`What it styles is ${key.length} characters written out: at most ${LONGEST_SHAPE_KEY} are stored`,
			)
		rows.ruleRows.push({
			id: ruleId,
			releaseId,
			element: shape.element,
			decoration: shape.decoration,
			keyboardFocus: shape.keyboardFocus,
			inAnyState: shape.inAnyState,
			relation: shape.relation,
			shapeKey: key,
			note: rule.note ?? null,
		})
		for (const className of shape.styled)
			rows.classRows.push({ ruleId, wornBy: 'styled', className })
		for (const className of shape.related)
			rows.classRows.push({ ruleId, wornBy: 'related', className })

		const settingOf = (
			target: SettingTarget,
			given: { value: SettingValue; note?: string | undefined },
		) => {
			const piece = ruleSettingWords(label, target)
			const { kind, name } = target
			const targetRow =
				kind === 'part'
					? partTarget(target.whose, name, piece)
					: kind === 'specPart'
						? { specPart: name }
						: { property: name }
			setting(piece, targetRow, given, ruleId)
		}
		for (const [name, given] of entriesOf(rule.parts))
			settingOf({ kind: 'part', whose: 'own', name }, given)
		for (const [name, given] of entriesOf(rule.parentParts))
			settingOf({ kind: 'part', whose: 'parent', name }, given)
		for (const [name, given] of entriesOf(rule.specParts))
			settingOf({ kind: 'specPart', name }, given)
		for (const [name, given] of entriesOf(rule.properties))
			settingOf({ kind: 'property', name }, given)
		// A property the theme makes joins its own setting; one it doesn't, its parent's by name. One
		// whose formula couldn't become a row is reported there alone.
		for (const property of rule.makes ?? []) {
			const settingId = madeSettingIds.get(property)
			if (settingId !== undefined) rows.madeRows.push({ settingId, property, ruleId })
			else if (file.madeProperties?.[property] === undefined) {
				if (file.parent) rows.parentMadeRows.push({ ruleId, property })
				else
					report(
						ruleMakesWords(label, property),
						`The theme has no formula for ${property}, and no parent that could have one`,
					)
			}
		}
	}
	return findings.length > 0 ? { findings } : { rows }
}
