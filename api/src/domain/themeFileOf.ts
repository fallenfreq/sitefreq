// The theme file made from a release's pieces (themePieces.ts): what a draft patches, an export
// gives and the file hash is taken from (T-224). The rows keep no order of rules or classes and
// fill defaults, so the file has one form: rules in shape-key order, classes and made properties
// sorted, defaults left out (`keyboardFocus: false` and `inAnyState: false` are written as no key).
//
// Plain code, so an admin's browser runs it too.
import type { StoredValueRead } from './storedValue.js'
import type { ThemeFile, ThemeValue } from './themeFile.js'
import type { PartPiece, RulePiece, SettingTarget, ThemePieces } from './themePieces.js'

type Rule = NonNullable<ThemeFile['rules']>[number]
type Part = NonNullable<ThemeFile['parts']>[string]
interface Setting<Value> {
	value: Value
	note?: string
}

// A map, or no key when it's empty, as the file leaves an empty map out.
const mapOf = <Value>(entries: [string, Value][]): Record<string, Value> | undefined =>
	entries.length === 0 ? undefined : Object.fromEntries(entries)

const withNote = (note: string | null) => (note === null ? {} : { note })

/** A release's file, without `$schema`, which is never stored. Throws when a piece can't be made, as
 * only a release whose rows all make pieces has a file. */
export function themeFileOf(pieces: ThemePieces): ThemeFile {
	const { record, tokens, parts, themeWide, madeProperties, rules, unmade } = pieces
	const faults = unmade.map(({ piece, fault }) => `${piece}: ${fault}`)
	const valueOf = <Value>(piece: string, read: StoredValueRead<Value>): Value | undefined => {
		if ('value' in read) return read.value
		faults.push(`${piece}: ${read.fault}`)
		return undefined
	}
	// A map's entry for a setting: its value with its note; none when it can't be read.
	const entryOf = <Value>(
		key: string,
		piece: string,
		read: StoredValueRead<Value>,
		note: string | null,
	): [string, Setting<Value>][] => {
		const value = valueOf(piece, read)
		return value === undefined ? [] : [[key, { value, ...withNote(note) }]]
	}

	const partOf = ({
		name,
		label,
		type,
		passesDown,
		workedOut,
		defaultOrFormula,
		note,
	}: PartPiece): [string, Part] => {
		const value =
			defaultOrFormula === undefined
				? undefined
				: valueOf(`the part ${name}`, defaultOrFormula)
		return [
			name,
			{
				label,
				type,
				...(passesDown ? { passesDown } : {}),
				...(value === undefined ? {} : workedOut ? { formula: value } : { default: value }),
				...withNote(note),
			},
		]
	}

	const ruleOf = ({ shape, settings, makes, note }: RulePiece): Rule => {
		const piece = (target: SettingTarget) => `a rule's setting of ${target.name}`
		const of = (keep: (target: SettingTarget) => boolean) =>
			mapOf(
				settings
					.filter(({ target }) => keep(target))
					.flatMap(({ target, value, note: settingNote }) =>
						entryOf(target.name, piece(target), value, settingNote),
					),
			)
		// A property is never cleared: its value is read by the schema that has no clearing.
		const properties = mapOf(
			settings.flatMap(
				({ target, value, note: settingNote }): [string, Setting<ThemeValue>][] => {
					if (target.kind !== 'property') return []
					const read = valueOf(piece(target), value)
					if (read === null) faults.push(`${piece(target)}: a property can't be cleared`)
					return read === undefined || read === null
						? []
						: [[target.name, { value: read, ...withNote(settingNote) }]]
				},
			),
		)
		const ownParts = of((target) => target.kind === 'part' && target.whose === 'own')
		const parentParts = of((target) => target.kind === 'part' && target.whose === 'parent')
		const specParts = of((target) => target.kind === 'specPart')
		return {
			classes: [...shape.styled],
			...(shape.element === null ? {} : { element: shape.element }),
			...(shape.decoration === null ? {} : { decoration: shape.decoration }),
			...(shape.keyboardFocus ? { keyboardFocus: true } : {}),
			...(shape.inAnyState ? { inAnyState: true } : {}),
			...(shape.relation === 'inside' ? { inside: [...shape.related] } : {}),
			...(shape.relation === 'hasChild' ? { hasChild: [...shape.related] } : {}),
			...(shape.relation === 'has' ? { has: [...shape.related] } : {}),
			...(ownParts === undefined ? {} : { parts: ownParts }),
			...(parentParts === undefined ? {} : { parentParts }),
			...(specParts === undefined ? {} : { specParts }),
			...(properties === undefined ? {} : { properties }),
			...(makes.length === 0 ? {} : { makes }),
			...withNote(note),
		}
	}

	const tokenMap = mapOf(
		tokens.flatMap(({ name, value, note }) => entryOf(name, `the token ${name}`, value, note)),
	)
	const partMap = mapOf(parts.map(partOf))
	const parentPartMap = mapOf(
		themeWide.flatMap(({ part, value, note }) =>
			entryOf(part, `the parent's part ${part}`, value, note),
		),
	)
	const madeMap = mapOf(
		madeProperties.flatMap(({ property, value, note }) =>
			entryOf(property, `the made property ${property}`, value, note),
		),
	)
	const ruleList = rules.map(ruleOf)

	if (faults.length > 0)
		throw new Error(`${record.name} ${record.version} has no file: ${faults.join('; ')}`)
	return {
		engines: { sitefreq: record.sitefreqRange },
		id: record.id,
		name: record.name,
		...(record.class === null ? {} : { class: record.class }),
		version: record.version,
		...(record.author === null ? {} : { author: record.author }),
		...(record.parent === null || record.parentVersions === null
			? {}
			: { parent: { id: record.parent, versions: record.parentVersions } }),
		...withNote(record.note),
		...(record.codeColors === null ? {} : { codeColors: record.codeColors }),
		colorScheme: record.colorScheme,
		...(tokenMap === undefined ? {} : { tokens: tokenMap }),
		...(partMap === undefined ? {} : { parts: partMap }),
		...(parentPartMap === undefined ? {} : { parentParts: parentPartMap }),
		...(madeMap === undefined ? {} : { madeProperties: madeMap }),
		...(ruleList.length === 0 ? {} : { rules: ruleList }),
	}
}
