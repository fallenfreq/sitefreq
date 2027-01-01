// Releases' rows read once into each release's pieces (T-206), in the theme file's terms: its
// record, tokens, parts, values for its parent's parts, made properties, and rules with their
// settings, each with its note, which the build ignores. Each value is read back by its shape
// (storedValue.ts), or says what's wrong with what's stored, and rows that make no piece are
// listed: one damaged row is only that piece. Whether this release has a name a piece uses is the
// build's question, not this one's.
//
// The file's order of rules and of a rule's classes isn't stored: rules come back by shape key,
// classes and made properties sorted. Everything else comes back in the order the rows give it.
// Each value is read by the schema schemaOfSetting gives its setting (storedValue.ts): a token's,
// a rule's cleared part, parent's part or spec part, or the rest.
//
// Plain code, from rows already read (themeRead.ts) or made from a file (themeRows.ts), so an
// admin's browser runs it too (T-201's "Where it runs is the caller's choice").
import type { ColorScheme } from '../schemas/theme.js'
import { byCodeUnit } from './codeUnits.js'
import type { Shape } from './shapeKey.js'
import { type StoredValueRead, readStoredValue, readsOfSettings } from './storedValue.js'
import type { ThemeTokenValue, ThemeValue } from './themeFile.js'
import { themeClearableValue, themeTokenValue, themeValue } from './themeFile.js'
import type { ThemeRows } from './themeRows.js'

/** A release's own row with its theme's: the build checks its class and parent. `id` and `parent`
 * are themes' IDs, the same in every release. */
export interface ThemeRecord {
	id: string
	releaseId: string
	name: string
	class: string | null
	author: string | null
	parent: string | null
	parentVersions: string | null
	version: string
	sitefreqRange: string
	/** The colour scheme of its code, by name: one this release has or not. */
	codeColors: string | null
	colorScheme: ColorScheme
	note: string | null
}

export interface TokenPiece {
	name: string
	value: StoredValueRead<ThemeTokenValue>
	note: string | null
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
	note: string | null
}

/** A value a child gives one of its parent's parts for the whole theme. */
export interface ThemeWidePiece {
	part: string
	value: StoredValueRead<ThemeValue>
	note: string | null
}

export interface MadePropertyPiece {
	property: string
	value: StoredValueRead<ThemeValue>
	note: string | null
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
	note: string | null
}

export interface RulePiece {
	shape: Shape
	settings: RuleSettingPiece[]
	/** The made properties it joins, its own theme's or its parent's, sorted. */
	makes: string[]
	note: string | null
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

// What a setting row sets: a target a rule's setting has, a token, or a part of its own release
// that isn't among the rows.
type SetTarget = SettingTarget | { kind: 'token'; name: string } | { kind: 'missingPart' }

// The releases whose ids are given, in that order. A release the rows don't hold is an error, as
// the caller read them for those ids.
export function themePieces(rows: ThemeRows, releaseIds: readonly string[]): ThemePieces[] {
	const readsOf = readsOfSettings(rows)
	const partNames = new Map(rows.partRows.map(({ id, name }) => [id, name]))
	const partsOf = Map.groupBy(rows.partRows, ({ releaseId }) => releaseId)
	const rulesOf = Map.groupBy(rows.ruleRows, ({ releaseId }) => releaseId)
	const classesOf = Map.groupBy(rows.classRows, ({ ruleId }) => ruleId)
	const madeOf = Map.groupBy([...rows.madeRows, ...rows.parentMadeRows], ({ ruleId }) => ruleId)
	const settingsOf = Map.groupBy(
		rows.settingRows,
		(setting) => setting.ruleId ?? setting.releaseId,
	)

	const targetOf = (setting: ThemeRows['settingRows'][number]): SetTarget => {
		if (setting.tokenName !== null) return { kind: 'token', name: setting.tokenName }
		if (setting.property !== null) return { kind: 'property', name: setting.property }
		if (setting.specPart !== null) return { kind: 'specPart', name: setting.specPart }
		if (setting.parentPart !== null)
			return { kind: 'part', whose: 'parent', name: setting.parentPart }
		const name = setting.partId === null ? undefined : partNames.get(setting.partId)
		return name === undefined ? { kind: 'missingPart' } : { kind: 'part', whose: 'own', name }
	}
	const missingPart = "It sets a part that isn't there"

	return releaseIds.map((releaseId): ThemePieces => {
		const release = rows.releaseRows.find(({ id }) => id === releaseId)
		const theme = rows.themeRows.find(({ id }) => id === release?.themeId)
		if (!release || !theme) throw new Error(`Release ${releaseId} isn't installed`)
		const unmade: UnmadePiece[] = []
		const tokens: TokenPiece[] = []
		const themeWide: ThemeWidePiece[] = []
		const madeProperties: MadePropertyPiece[] = []
		const defaultsAndFormulas = new Map<string, StoredValueRead<ThemeValue>>()

		for (const setting of settingsOf.get(releaseId) ?? []) {
			const reads = readsOf(setting)
			const piece = `the setting ${setting.id}`
			const { note } = setting
			const target = targetOf(setting)
			if (target.kind === 'token')
				tokens.push({
					name: target.name,
					value: readStoredValue(themeTokenValue, setting.value, reads),
					note,
				})
			else if (target.kind === 'property')
				madeProperties.push({
					property: target.name,
					value: readStoredValue(themeValue, setting.value, reads),
					note,
				})
			else if (target.kind === 'specPart')
				unmade.push({ piece, fault: 'A spec part is set only by a rule' })
			else if (target.kind === 'missingPart') unmade.push({ piece, fault: missingPart })
			else if (target.whose === 'own')
				defaultsAndFormulas.set(
					target.name,
					readStoredValue(themeValue, setting.value, reads),
				)
			else
				themeWide.push({
					part: target.name,
					value: readStoredValue(themeValue, setting.value, reads),
					note,
				})
		}

		const parts = (partsOf.get(releaseId) ?? [])
			.toSorted((a, b) => byCodeUnit(a.name, b.name))
			.map((part): PartPiece => {
				const set = defaultsAndFormulas.get(part.name)
				return {
					name: part.name,
					label: part.label,
					type: part.valueType,
					passesDown: part.passesDown,
					workedOut: part.workedOut,
					...(set === undefined ? {} : { defaultOrFormula: set }),
					note: part.note,
				}
			})

		const rules = (rulesOf.get(releaseId) ?? [])
			.toSorted((a, b) => byCodeUnit(a.shapeKey, b.shapeKey))
			.map((rule): RulePiece => {
				const classes = classesOf.get(rule.id) ?? []
				const worn = (by: 'styled' | 'related') =>
					classes
						.filter(({ wornBy }) => wornBy === by)
						.map(({ className }) => className)
						.toSorted()
				const settings: RuleSettingPiece[] = []
				for (const setting of settingsOf.get(rule.id) ?? []) {
					const target = targetOf(setting)
					if (target.kind === 'token' || target.kind === 'missingPart') {
						unmade.push({
							piece: `the setting ${setting.id}`,
							fault:
								target.kind === 'token'
									? 'A token is set only for the whole theme'
									: missingPart,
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
						note: setting.note,
					})
				}
				return {
					shape: {
						element: rule.element,
						decoration: rule.decoration,
						keyboardFocus: rule.keyboardFocus,
						inAnyState: rule.inAnyState,
						relation: rule.relation,
						styled: worn('styled'),
						related: worn('related'),
					},
					settings,
					makes: (madeOf.get(rule.id) ?? []).map(({ property }) => property).toSorted(),
					note: rule.note,
				}
			})

		return {
			record: {
				id: theme.id,
				releaseId: release.id,
				name: release.name,
				class: release.activationClass,
				author: theme.author,
				parent: theme.parentThemeId,
				parentVersions: release.parentVersions,
				version: release.version,
				sitefreqRange: release.sitefreqRange,
				codeColors: release.codeColors,
				colorScheme: release.colorScheme,
				note: release.note,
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
