// The record of the last release (T-206): its versions, and what themes could use in it. The release
// command (`pnpm release`) writes it, as api/last-release.json; the tests check it equals this
// release's, so any change to what themes can use is a release, made in the same change, and a theme
// published between releases never states a version that lacks a name it uses.
import { THEME_PROPERTIES, THEME_PROPERTY_PLACES } from '@sitefreq/design-system/themeProperties'
import { TOKEN_DEFAULTS } from '@sitefreq/design-system/tokens'
import { SPEC_VERSION } from '@sitefreq/design-system/version'
import semver from 'semver'
import { z } from 'zod'
import { LAST_CHANGE_FOR_THEMES, PLATFORM_VERSION } from '../version.js'
import { byCodeUnit } from './codeUnits.js'
import {
	DEPRECATED_NAMES,
	NAME_KIND_WORDS,
	NAME_KINDS,
	type NameKind,
	RELEASE_NAMES,
} from './releaseNames.js'
import { themeGrammar } from './themeValues.js'

const version = z
	.string()
	.refine(
		(text) => semver.valid(text) === text && semver.prerelease(text) === null,
		'A release version: MAJOR.MINOR.PATCH',
	)
const namesByKind = z.record(z.enum(NAME_KINDS), z.array(z.string()).readonly())

export const releaseRecord = z.strictObject({
	platform: version,
	spec: version,
	lastChangeForThemes: version,
	names: namesByKind,
	deprecated: namesByKind,
	// css-tree's rules for each property themes can use and what those reach (themeGrammar).
	grammar: z.record(z.string(), z.string().nullable()),
	// The tokens with a default (TOKEN_DEFAULTS), which a main theme needn't set.
	tokenDefaults: z.array(z.string()).readonly(),
	// Where a theme may set each property (T-216): a stricter place takes something away from every
	// theme setting it elsewhere, with no name changing to show it.
	places: z.record(z.string(), z.enum(THEME_PROPERTY_PLACES)),
})
export type ReleaseRecord = z.infer<typeof releaseRecord>

/** What themes can use in this release, as a record holds it. */
const namesByKindAndGrammar = releaseRecord.pick({
	names: true,
	deprecated: true,
	grammar: true,
	tokenDefaults: true,
	places: true,
})
export type ThemesCanUse = z.infer<typeof namesByKindAndGrammar>

// Each list in code-unit order, so the record changes only when a name does.
const sortedByKind = (names: Readonly<Record<NameKind, readonly string[]>>) =>
	Object.fromEntries(
		NAME_KINDS.map((kind) => [
			kind,
			[...names[kind]].sort(byCodeUnit),
		]),
	)

export function themesCanUse(): ThemesCanUse {
	return namesByKindAndGrammar.parse({
		names: sortedByKind(RELEASE_NAMES),
		deprecated: sortedByKind(DEPRECATED_NAMES),
		grammar: themeGrammar(),
		tokenDefaults: Object.keys(TOKEN_DEFAULTS).toSorted(),
		places: Object.fromEntries(
			THEME_PROPERTIES.toSorted((a, b) => byCodeUnit(a.name, b.name)).map(
				({ name, place }) => [
					name,
					place,
				],
			),
		),
	})
}

/** This release, as its record holds it. */
export function thisRelease(): ReleaseRecord {
	return {
		platform: PLATFORM_VERSION,
		spec: SPEC_VERSION,
		lastChangeForThemes: LAST_CHANGE_FOR_THEMES,
		...themesCanUse(),
	}
}

type NamesOfKinds = Partial<Record<NameKind, string[]>>

/** What changed for themes since a release: names by kind, and the grammar's rules by name. */
export interface ChangesForThemes {
	removed: NamesOfKinds
	added: NamesOfKinds
	deprecated: NamesOfKinds
	undeprecated: NamesOfKinds
	grammar: string[]
	defaultsAdded: string[]
	defaultsRemoved: string[]
	// The properties in both whose place is stricter, or looser, than in the last release.
	placesStricter: string[]
	placesLooser: string[]
}

// Names in `from` that `to` hasn't, by kind; kinds with none left out.
function missing(from: ReleaseRecord['names'], to: ReleaseRecord['names']): NamesOfKinds {
	const out: NamesOfKinds = {}
	for (const kind of NAME_KINDS) {
		const kept = new Set(to[kind])
		const gone = from[kind].filter((name) => !kept.has(name))
		if (gone.length > 0) out[kind] = gone
	}
	return out
}

// How strict each place is: each one's boxes are among the one before's (any rule; a box that holds
// no blocks or a decoration; only the theme's own decorations), so the design system's order is it.
const strictness = (place: (typeof THEME_PROPERTY_PLACES)[number]) =>
	THEME_PROPERTY_PLACES.indexOf(place)

// The properties in both records whose place moved the way `moved` says.
function placesMoved(
	last: ThemesCanUse['places'],
	now: ThemesCanUse['places'],
	moved: (from: number, to: number) => boolean,
): string[] {
	return Object.entries(now)
		.flatMap(([name, place]) => {
			const was = last[name]
			return was !== undefined && moved(strictness(was), strictness(place)) ? [name] : []
		})
		.sort(byCodeUnit)
}

export function changesForThemes(last: ThemesCanUse, now: ThemesCanUse): ChangesForThemes {
	const ruleNames = new Set([...Object.keys(last.grammar), ...Object.keys(now.grammar)])
	return {
		removed: missing(last.names, now.names),
		added: missing(now.names, last.names),
		deprecated: missing(now.deprecated, last.deprecated),
		undeprecated: missing(last.deprecated, now.deprecated),
		grammar: [...ruleNames].filter((name) => last.grammar[name] !== now.grammar[name]).sort(),
		defaultsAdded: now.tokenDefaults.filter((name) => !last.tokenDefaults.includes(name)),
		defaultsRemoved: last.tokenDefaults.filter((name) => !now.tokenDefaults.includes(name)),
		placesStricter: placesMoved(last.places, now.places, (from, to) => to > from),
		placesLooser: placesMoved(last.places, now.places, (from, to) => to < from),
	}
}

const anyNames = (names: NamesOfKinds) => Object.keys(names).length > 0
const listed = (names: NamesOfKinds) =>
	Object.entries(names).map(([kind, list]) => `${kind}: ${list.join(', ')}`)

/** Whether a change to css-tree's rules takes anything away from what themes can write, or only
 * adds: the maintainer's call, as no check can tell. */
export type GrammarChange = 'adds' | 'takes-away'
export type Bump = 'major' | 'minor' | 'patch'
const BUMPS: readonly Bump[] = ['patch', 'minor', 'major']
const atLeast = (a: Bump, b: Bump): Bump => (BUMPS.indexOf(a) >= BUMPS.indexOf(b) ? a : b)

/** The next release's record from the last's and what themes can use now, or why there can't be
 * one. A name removed must have been deprecated in the last release; removing one, a grammar
 * change that takes something away, or a property's place made stricter, is a major of the
 * platform and the spec and raises the last change for themes; anything else that changes for
 * themes is at least a minor of both. */
export function nextRelease(
	last: ReleaseRecord,
	now: ThemesCanUse,
	{ bump, grammar }: { bump: Bump; grammar?: GrammarChange },
): { record: ReleaseRecord; changes: ChangesForThemes } | { refused: string[] } {
	const changes = changesForThemes(last, now)
	const refused: string[] = []
	for (const kind of NAME_KINDS) {
		const had = new Set(now.names[kind])
		for (const name of now.deprecated[kind])
			if (!had.has(name))
				refused.push(
					`${name} is deprecated, but this release has no ${NAME_KIND_WORDS[kind]} ${name}`,
				)
		const wasDeprecated = new Set(last.deprecated[kind])
		for (const name of changes.removed[kind] ?? [])
			if (!wasDeprecated.has(name))
				refused.push(
					`The ${NAME_KIND_WORDS[kind]} ${name} was removed without being deprecated first: deprecate it in a release, and remove it in a later one`,
				)
	}
	// A token the spec adds comes with a default, so main themes made before it still have it; and a
	// default stays, as main themes rely on it.
	for (const token of changes.added.token ?? [])
		if (!now.tokenDefaults.includes(token))
			refused.push(`The token ${token} was added without a default (TOKEN_DEFAULTS)`)
	for (const token of changes.defaultsRemoved)
		if (now.names.token.includes(token))
			refused.push(`The token ${token} lost its default: main themes made before rely on it`)
	if (changes.grammar.length > 0 && grammar === undefined)
		refused.push(
			`css-tree's rules changed for ${changes.grammar.join(', ')}: say whether any takes something away (--grammar takes-away) or they only add (--grammar adds)`,
		)
	if (refused.length > 0) return { refused }

	const takesAway =
		anyNames(changes.removed) || grammar === 'takes-away' || changes.placesStricter.length > 0
	const changesThemes =
		takesAway
		|| anyNames(changes.added)
		|| anyNames(changes.deprecated)
		|| anyNames(changes.undeprecated)
		|| changes.grammar.length > 0
		|| changes.defaultsAdded.length > 0
		|| changes.placesLooser.length > 0
	const forThemes: Bump | undefined = takesAway ? 'major' : changesThemes ? 'minor' : undefined
	const raise = (from: string, by: Bump) => {
		const raised = semver.inc(from, by)
		if (raised === null) throw new Error(`${from} isn't a version`)
		return raised
	}
	const platform = raise(last.platform, forThemes ? atLeast(bump, forThemes) : bump)
	return {
		record: {
			platform,
			spec: forThemes ? raise(last.spec, forThemes) : last.spec,
			lastChangeForThemes: takesAway ? platform : last.lastChangeForThemes,
			...now,
		},
		changes,
	}
}

/** The changes, one line each, as the release command and the record's test say them. */
export function describeChanges(changes: ChangesForThemes): string[] {
	return [
		...listed(changes.removed).map((line) => `Removed ${line}`),
		...listed(changes.added).map((line) => `Added ${line}`),
		...listed(changes.deprecated).map((line) => `Deprecated ${line}`),
		...listed(changes.undeprecated).map((line) => `No longer deprecated ${line}`),
		...(changes.grammar.length > 0
			? [`css-tree's rules changed: ${changes.grammar.join(', ')}`]
			: []),
		...(changes.defaultsAdded.length > 0
			? [`Defaults added: ${changes.defaultsAdded.join(', ')}`]
			: []),
		...(changes.defaultsRemoved.length > 0
			? [`Defaults removed: ${changes.defaultsRemoved.join(', ')}`]
			: []),
		...(changes.placesStricter.length > 0
			? [`Set in fewer places: ${changes.placesStricter.join(', ')}`]
			: []),
		...(changes.placesLooser.length > 0
			? [`Set in more places: ${changes.placesLooser.join(', ')}`]
			: []),
	]
}
