// Themes put back together from T-185's tables, each as its theme file holds it (T-185's "Read
// whole"): names in place of ids, each value put back into the file's form by the one reader. So
// the stylesheet knows only the file's form, the one a theme's author writes. The whole theme is
// then checked by the file's own schema, so what the tables hold wrongly fails here with a message.
//
// The file's order of rules and of a rule's classes isn't stored: rules come back by shape key,
// classes as the key sorts them.
//
// Plain code, from rows already read (themeRead.ts reads them), so an admin's browser runs it too
// (T-201's "Where it runs is the caller's choice").
import { z } from 'zod'
import { fromStoredValue, readsOfSettings, schemaOfSetting } from './storedValue.js'
import { type ThemeFile, themeFile } from './themeFile.js'
import type { ThemeRows } from './themeRead.js'

// A value a setting gives, with its note.
interface Given {
	value: unknown
	note?: string
}

// A map or list under its key, the key left out when it's empty, as the file's schema wants.
const mapUnlessEmpty = <Key extends string>(key: Key, entries: [string, unknown][]) =>
	entries.length === 0 ? {} : { [key]: Object.fromEntries(entries) }
const listUnlessEmpty = <Key extends string>(key: Key, items: unknown[]) =>
	items.length === 0 ? {} : { [key]: items }
const withNote = <Rest extends object>(rest: Rest, note: string | null) =>
	note === null ? rest : { ...rest, note }

// The themes, in the order given. A theme id the rows don't hold is an error, as the caller read
// them for those ids.
export function themeFilesFromRows(rows: ThemeRows, ids: readonly string[]): ThemeFile[] {
	const {
		themeRows,
		partRows,
		ruleRows,
		classRows,
		settingRows,
		madeRows,
		partReads,
		tokenReads,
		specPartReads,
	} = rows
	const readsOf = readsOfSettings({ partReads, tokenReads, specPartReads })

	const partsOf = Map.groupBy(partRows, ({ themeId }) => themeId)
	const rulesOf = Map.groupBy(ruleRows, ({ themeId }) => themeId)
	const classesOf = Map.groupBy(classRows, ({ ruleId }) => ruleId)
	const madeOf = Map.groupBy(madeRows, ({ ruleId }) => ruleId)
	const settingsOf = Map.groupBy(settingRows, ({ setting }) => setting.ruleId ?? setting.themeId)

	return ids.map((themeId) => {
		const theme = themeRows.find(({ id }) => id === themeId)
		if (!theme) throw new Error(`Theme ${themeId} isn't installed`)

		// What a group of settings (the whole theme's, or a rule's) sets, by kind.
		const sorted = (ownerId: string) => {
			const tokens: [string, Given][] = []
			const ownParts: [string, Given][] = []
			const parentParts: [string, Given][] = []
			const specParts: [string, Given][] = []
			const properties: [string, Given][] = []
			for (const { setting, partName, partThemeId } of settingsOf.get(ownerId) ?? []) {
				let value: unknown
				try {
					value = fromStoredValue(
						schemaOfSetting(setting),
						setting.value,
						readsOf(setting),
					)
				} catch (error) {
					const why = error instanceof Error ? error.message : String(error)
					throw new Error(`${theme.name}'s setting ${setting.id}: ${why}`)
				}
				const given: Given = withNote({ value }, setting.note)
				if (setting.tokenName !== null) tokens.push([setting.tokenName, given])
				else if (setting.specPart !== null) specParts.push([setting.specPart, given])
				else if (setting.property !== null) properties.push([setting.property, given])
				else if (partName === null || partThemeId === null)
					throw new Error(`Setting ${setting.id} sets a part that isn't there`)
				else if (partThemeId === themeId) ownParts.push([partName, given])
				else parentParts.push([partName, given])
			}
			return { tokens, ownParts, parentParts, specParts, properties }
		}

		const whole = sorted(themeId)
		const wholeOwnParts = new Map(whole.ownParts)
		const themeParts = (partsOf.get(themeId) ?? []).map((part): [string, unknown] => {
			const set = wholeOwnParts.get(part.name)
			return [
				part.name,
				withNote(
					{
						label: part.label,
						type: part.valueType,
						...(part.passesDown ? { passesDown: true } : {}),
						...(set === undefined
							? {}
							: part.workedOut
								? { formula: set.value }
								: { default: set.value }),
					},
					part.note,
				),
			]
		})

		const rules = (rulesOf.get(themeId) ?? [])
			.toSorted((a, b) => (a.shapeKey < b.shapeKey ? -1 : a.shapeKey > b.shapeKey ? 1 : 0))
			.map((rule) => {
				const classes = classesOf.get(rule.id) ?? []
				const worn = (by: 'styled' | 'related') =>
					classes
						.filter(({ wornBy }) => wornBy === by)
						.map(({ className }) => className)
						.toSorted()
				const sets = sorted(rule.id)
				return withNote(
					{
						classes: worn('styled'),
						...(rule.element === null ? {} : { element: rule.element }),
						...(rule.decoration === null ? {} : { decoration: rule.decoration }),
						...(rule.keyboardFocus ? { keyboardFocus: true } : {}),
						...(rule.relation === null ? {} : { [rule.relation]: worn('related') }),
						...mapUnlessEmpty('parts', sets.ownParts),
						...mapUnlessEmpty('parentParts', sets.parentParts),
						...mapUnlessEmpty('specParts', sets.specParts),
						...mapUnlessEmpty('properties', sets.properties),
						...listUnlessEmpty(
							'makes',
							(madeOf.get(rule.id) ?? []).map(({ property }) => property).toSorted(),
						),
						// Not a rule's: the file's schema refuses it, with a message.
						...mapUnlessEmpty('tokens', sets.tokens),
					},
					rule.note,
				)
			})

		const read = themeFile.safeParse(
			withNote(
				{
					format: 1,
					id: theme.id,
					name: theme.name,
					...(theme.activationClass === null ? {} : { class: theme.activationClass }),
					version: theme.version,
					...(theme.parentThemeId === null ? {} : { parent: theme.parentThemeId }),
					...mapUnlessEmpty('tokens', whole.tokens),
					...mapUnlessEmpty('parts', themeParts),
					...mapUnlessEmpty('parentParts', whole.parentParts),
					...mapUnlessEmpty('madeProperties', whole.properties),
					// Not the whole theme's: the file's schema refuses it, with a message.
					...mapUnlessEmpty('specParts', whole.specParts),
					...listUnlessEmpty('rules', rules),
				},
				theme.note,
			),
		)
		if (!read.success)
			throw new Error(
				`${theme.name}, as the tables hold it, isn't a theme file:\n${z.prettifyError(read.error)}`,
			)
		return read.data
	})
}
