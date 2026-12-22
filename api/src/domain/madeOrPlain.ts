// A property is made from parts or set plainly, never both (T-185's Parts), as the cascade would
// pick one. Checked per longhand, a group's logical and physical names counting as one, as which
// physical side a logical name means depends on the writing mode; per target, the rule's decoration,
// as which elements two rules meet on can't be known from their shapes; within a theme, and between
// a theme and its parent. The longhands and groups are W3C's, from the design system.
import {
	LOGICAL_PROPERTY_GROUPS,
	THEME_PROPERTY_LONGHANDS,
} from '@sitefreq/design-system/themePropertyLonghands'
import { ruleLabel } from './shapeKey.js'
import type { RulePiece } from './themePieces.js'

const LONGHANDS: ReadonlyMap<string, readonly string[]> = new Map(
	Object.entries(THEME_PROPERTY_LONGHANDS),
)
interface InGroup {
	group: string
	logical: boolean
}
const GROUP_OF: ReadonlyMap<string, InGroup> = new Map(
	Object.entries(LOGICAL_PROPERTY_GROUPS).flatMap(([group, { logical, physical }]) =>
		[...logical, ...physical].map((name): [string, InGroup] => [
			name,
			{ group, logical: logical.some((each) => each === name) },
		]),
	),
)

// A property this release hasn't is kept as stored, so it counts as itself.
const longhandsOf = (property: string) => LONGHANDS.get(property) ?? [property]

// The longhands two properties meet on, if they do: the same one, or a logical and a physical one
// of a group.
function meeting(mine: string, theirs: string) {
	for (const a of longhandsOf(mine))
		for (const b of longhandsOf(theirs)) {
			const [inA, inB] = [GROUP_OF.get(a), GROUP_OF.get(b)]
			if (a === b || (inA && inB && inA.group === inB.group && inA.logical !== inB.logical))
				return { a, b }
		}
	return undefined
}

// Why two different names count as one.
function why(mine: string, theirs: string, { a, b }: { a: string; b: string }): string {
	if (mine === theirs) return ''
	const notes: string[] = []
	if (a === b && mine !== a && theirs !== a) notes.push(`${mine} and ${theirs} both set ${a}`)
	else {
		if (mine !== a) notes.push(`${mine} sets ${a}`)
		if (theirs !== b) notes.push(`${theirs} sets ${b}`)
		if (a !== b) notes.push(`${a} and ${b} count as one: a logical and a physical side`)
	}
	return ` (${notes.join(', and ')})`
}

/** Whether two properties set one longhand, by the rule above; if so, why two names count as one
 * (none when they're the same name). */
export function propertiesMeet(mine: string, theirs: string): { why: string } | undefined {
	const met = meeting(mine, theirs)
	return met && { why: why(mine, theirs, met) }
}

/** A theme that's on and its rules. */
export interface ThemeOfRules {
	id: string
	name: string
	parent: string | null
	rules: readonly RulePiece[]
}

interface Setting {
	theme: ThemeOfRules
	rule: RulePiece
	property: string
	made: boolean
}

/** Why a rule may not set a property plainly, or join its formula (`made`): none if it may. */
export type MadeAndPlainClashes = (rule: RulePiece, made: boolean, property: string) => string[]

/**
 * The clashes of the themes that are on, each its parent's after it. Each warns on one piece: a
 * child's, plain or made, as a child's conflict never warns on its parent; within a theme, the plain
 * setting. A rule setting a property plainly and joining its formula is the rule's own clash, not
 * this one.
 */
export function madeAndPlainClashes(themes: readonly ThemeOfRules[]): MadeAndPlainClashes {
	const settingsOf = new Map<string, Setting[]>()
	for (const theme of themes)
		settingsOf.set(
			theme.id,
			theme.rules.flatMap((rule) => [
				...rule.settings.flatMap(({ target }) =>
					target.kind === 'property'
						? [{ theme, rule, property: target.name, made: false }]
						: [],
				),
				...rule.makes.map((property) => ({ theme, rule, property, made: true })),
			]),
		)
	const causes = new Map<RulePiece, Map<string, string[]>>()
	for (const theme of themes) {
		const own = settingsOf.get(theme.id) ?? []
		const parents = theme.parent === null ? [] : (settingsOf.get(theme.parent) ?? [])
		for (const setting of own) {
			const { rule, property, made } = setting
			const against = [
				...(made
					? []
					: own.filter(
							(other) =>
								other.made && !(other.rule === rule && other.property === property),
						)),
				...parents.filter((other) => other.made !== made),
			].filter((other) => other.rule.shape.decoration === rule.shape.decoration)
			// Each other property and theme once: its first rule, and how many rules.
			const met = new Map<
				string,
				{ other: Setting; at: { a: string; b: string }; rules: number }
			>()
			for (const other of against) {
				const at = meeting(property, other.property)
				if (!at) continue
				const key = JSON.stringify([other.theme.id, other.property])
				const known = met.get(key)
				if (known) known.rules += 1
				else met.set(key, { other, at, rules: 1 })
			}
			if (met.size === 0) continue
			const found = [...met.values()].map(({ other, at, rules }) => {
				const who =
					other.rule === rule
						? 'this rule'
						: `${ruleLabel(other.rule.shape)}${other.theme === theme ? '' : ` in ${other.theme.name}`}`
				const more = rules > 1 ? ` and ${rules - 1} other rule${rules > 2 ? 's' : ''}` : ''
				const does = other.made
					? `${rules > 1 ? 'make' : 'makes'} ${other.property} from parts`
					: `${rules > 1 ? 'set' : 'sets'} ${other.property} plainly`
				const cause = `${who}${more} ${does}, and a property is made from parts or set plainly, never both${why(property, other.property, at)}`
				return cause.charAt(0).toUpperCase() + cause.slice(1)
			})
			const ofRule = causes.get(rule) ?? new Map<string, string[]>()
			ofRule.set(JSON.stringify([made, property]), found)
			causes.set(rule, ofRule)
		}
	}
	return (rule, made, property) => causes.get(rule)?.get(JSON.stringify([made, property])) ?? []
}
