// The enabled themes' rows read once into each theme's pieces (T-206), in the theme file's terms:
// its record, tokens, parts, values for its parent's parts, made properties, and rules with their
// settings. Each value is read back by its shape (storedValue.ts), or says what's wrong with what's
// stored, and rows that make no piece are listed: one damaged row is only that piece. Whether this
// release has a name a piece uses is the build's question, not this one's.
//
// The file's order of rules and of a rule's classes isn't stored: rules come back by shape key,
// classes sorted. Everything else comes back in the order the tables give it. Each value is read by
// the schema schemaOfSetting gives its setting (storedValue.ts): a token's, a rule's cleared part or
// spec part, or the rest.
//
// Plain code, from rows already read (themeRead.ts reads them), so an admin's browser runs it too
// (T-201's "Where it runs is the caller's choice").
import { byCodeUnit } from './codeUnits.js'
import type { Shape } from './shapeKey.js'
import { type StoredValueRead, readStoredValue, readsOfSettings } from './storedValue.js'
import type { ThemeTokenValue, ThemeValue } from './themeFile.js'
import { themeClearableValue, themeTokenValue, themeValue } from './themeFile.js'
import type { ThemeRows } from './themeRead.js'

/** A theme's own row, as stored: the build checks its class and parent. */
export interface ThemeRecord {
	id: string
	name: string
	class: string | null
	parent: string | null
	version: string
	sitefreqRange: string
}

export interface TokenPiece {
	name: string
	value: StoredValueRead<ThemeTokenValue>
}

/** A part the theme declares, with its default or formula when it has one. */
export interface PartPiece {
	name: string
	label: string
	type: string
	passesDown: boolean
	/** A formula part, which no rule sets. */
	workedOut: boolean
	defaultOrFormula?: StoredValueRead<ThemeValue>
}

/** A value a child gives one of its parent's parts for the whole theme. */
export interface ThemeWidePiece {
	part: string
	value: StoredValueRead<ThemeValue>
}

export interface MadePropertyPiece {
	property: string
	value: StoredValueRead<ThemeValue>
}

/** What a rule's setting sets. */
export type SettingTarget =
	| { kind: 'property'; name: string }
	| { kind: 'specPart'; name: string }
	| { kind: 'part'; whose: 'own' | 'parent'; name: string }

export interface RuleSettingPiece {
	target: SettingTarget
	/** Cleared (`null`): unset there. */
	value: StoredValueRead<ThemeValue | null>
}

export interface RulePiece {
	shape: Shape
	settings: RuleSettingPiece[]
	/** The made properties it joins, sorted. */
	makes: string[]
}

/** Rows that make no piece of a theme file. */
export interface UnmadePiece {
	piece: string
	fault: string
}

export interface ThemePieces {
	record: ThemeRecord
	tokens: TokenPiece[]
	parts: PartPiece[]
	themeWide: ThemeWidePiece[]
	madeProperties: MadePropertyPiece[]
	rules: RulePiece[]
	unmade: UnmadePiece[]
}

// The themes whose ids are given, in that order. A theme id the rows don't hold is an error, as the
// caller read them for those ids.
export function themePieces(rows: ThemeRows, ids: readonly string[]): ThemePieces[] {
	const readsOf = readsOfSettings(rows)
	const partsOf = Map.groupBy(rows.partRows, ({ themeId }) => themeId)
	const rulesOf = Map.groupBy(rows.ruleRows, ({ themeId }) => themeId)
	const classesOf = Map.groupBy(rows.classRows, ({ ruleId }) => ruleId)
	const madeOf = Map.groupBy(rows.madeRows, ({ ruleId }) => ruleId)
	const settingsOf = Map.groupBy(
		rows.settingRows,
		({ setting }) => setting.ruleId ?? setting.themeId,
	)

	return ids.map((themeId): ThemePieces => {
		const theme = rows.themeRows.find(({ id }) => id === themeId)
		if (!theme) throw new Error(`Theme ${themeId} isn't installed`)
		const unmade: UnmadePiece[] = []
		const tokens: TokenPiece[] = []
		const themeWide: ThemeWidePiece[] = []
		const madeProperties: MadePropertyPiece[] = []
		const defaultsAndFormulas = new Map<string, StoredValueRead<ThemeValue>>()

		for (const { setting, partName, partThemeId } of settingsOf.get(themeId) ?? []) {
			const reads = readsOf(setting)
			const piece = `the setting ${setting.id}`
			if (setting.tokenName !== null)
				tokens.push({
					name: setting.tokenName,
					value: readStoredValue(themeTokenValue, setting.value, reads),
				})
			else if (setting.property !== null)
				madeProperties.push({
					property: setting.property,
					value: readStoredValue(themeValue, setting.value, reads),
				})
			else if (setting.specPart !== null)
				unmade.push({ piece, fault: 'A spec part is set only by a rule' })
			else if (partName === null || partThemeId === null)
				unmade.push({ piece, fault: "It sets a part that isn't there" })
			else if (partThemeId === themeId)
				defaultsAndFormulas.set(partName, readStoredValue(themeValue, setting.value, reads))
			else
				themeWide.push({
					part: partName,
					value: readStoredValue(themeValue, setting.value, reads),
				})
		}

		const parts = (partsOf.get(themeId) ?? []).map((part): PartPiece => {
			const set = defaultsAndFormulas.get(part.name)
			return {
				name: part.name,
				label: part.label,
				type: part.valueType,
				passesDown: part.passesDown,
				workedOut: part.workedOut,
				...(set === undefined ? {} : { defaultOrFormula: set }),
			}
		})

		const rules = (rulesOf.get(themeId) ?? [])
			.toSorted((a, b) => byCodeUnit(a.shapeKey, b.shapeKey))
			.map((rule): RulePiece => {
				const classes = classesOf.get(rule.id) ?? []
				const worn = (by: 'styled' | 'related') =>
					classes
						.filter(({ wornBy }) => wornBy === by)
						.map(({ className }) => className)
						.toSorted()
				const settings: RuleSettingPiece[] = []
				for (const { setting, partName, partThemeId } of settingsOf.get(rule.id) ?? []) {
					const target: SettingTarget | undefined =
						setting.property !== null
							? { kind: 'property', name: setting.property }
							: setting.specPart !== null
								? { kind: 'specPart', name: setting.specPart }
								: partName !== null && partThemeId !== null
									? {
											kind: 'part',
											whose: partThemeId === themeId ? 'own' : 'parent',
											name: partName,
										}
									: undefined
					if (target === undefined) {
						unmade.push({
							piece: `the setting ${setting.id}`,
							fault:
								setting.tokenName !== null
									? 'A token is set only for the whole theme'
									: "It sets a part that isn't there",
						})
						continue
					}
					settings.push({
						target,
						value: readStoredValue(
							target.kind === 'property' ? themeValue : themeClearableValue,
							setting.value,
							readsOf(setting),
						),
					})
				}
				return {
					shape: {
						element: rule.element,
						decoration: rule.decoration,
						keyboardFocus: rule.keyboardFocus,
						relation: rule.relation,
						styled: worn('styled'),
						related: worn('related'),
					},
					settings,
					makes: (madeOf.get(rule.id) ?? []).map(({ property }) => property).toSorted(),
				}
			})

		return {
			record: {
				id: theme.id,
				name: theme.name,
				class: theme.activationClass,
				parent: theme.parentThemeId,
				version: theme.version,
				sitefreqRange: theme.sitefreqRange,
			},
			tokens,
			parts,
			themeWide,
			madeProperties,
			rules,
			unmade,
		}
	})
}
