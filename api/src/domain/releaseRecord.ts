// The record of the last release (T-206): its versions, what themes could use in it, and the
// platform's own themes it shipped (T-224). The release command (`pnpm sitefreq:release`) writes
// it, as api/last-release.json; the tests check it equals this release's, so any change to what
// themes can use, or to Root or Dark, is a release, made in the same change, and a theme published
// between releases never states a version that lacks a name it uses.
import {
	SPEC_PART_TYPES,
	THEME_PROPERTIES,
	THEME_PROPERTY_PLACES,
} from '@sitefreq/design-system/themeProperties'
import {
	COMPOSITE_PART_TYPES,
	TOKEN_DEFAULTS,
	TOKEN_KIND_TYPES,
} from '@sitefreq/design-system/tokens'
import { SPEC_VERSION } from '@sitefreq/design-system/version'
import canonicalize from 'canonicalize'
import semver from 'semver'
import { z } from 'zod'
import { LAST_CHANGE_FOR_THEMES, PLATFORM_VERSION } from '../version.js'
import { byCodeUnit } from './codeUnits.js'
import { hexDigest } from './digest.js'
import { platformThemeFiles } from './platformThemes.js'
import {
	compositePartName,
	DEPRECATED_NAMES,
	NAME_KIND_WORDS,
	NAME_KINDS,
	type NameKind,
	RELEASE_NAMES,
	SPEC_NAME_KINDS,
} from './releaseNames.js'
import {
	sitefreqVersion,
	type ThemeFile,
	themeFileFormat,
	themeId,
	releaseVersion as version,
} from './themeFile.js'
import { releaseLevel, themeInterface, themeInterfaceOf } from './themeInterface.js'
import { themeReleaseOf } from './themeRelease.js'
import { themeGrammar } from './themeValues.js'

// A record made before a kind of name existed has none of it.
const NO_NAMES = Object.fromEntries(NAME_KINDS.map((kind) => [kind, []]))
const names = z.array(z.string()).readonly()
const namesByKind = z
	.record(z.string(), names)
	.transform((byKind) => ({ ...NO_NAMES, ...byKind }))
	.pipe(z.record(z.enum(NAME_KINDS), names))

export const releaseRecord = z.strictObject({
	platform: sitefreqVersion,
	spec: sitefreqVersion,
	lastChangeForThemes: sitefreqVersion,
	names: namesByKind,
	deprecated: namesByKind,
	// css-tree's rules for each property themes can use and what those reach (themeGrammar).
	grammar: z.record(z.string(), z.string().nullable()),
	// What each kind of token, each part of a composite token and each spec part holds, as the
	// spec gives it in CSS's value definition syntax (valueTypes): a theme's values are checked
	// against it, so a change can take something away with no name changing to show it.
	valueTypes: z.record(z.string(), z.string().nullable()),
	// The tokens with a default (TOKEN_DEFAULTS), which a main theme needn't set.
	tokenDefaults: z.array(z.string()).readonly(),
	// Where a theme may set each property (T-216): a stricter place takes something away from every
	// theme setting it elsewhere, with no name changing to show it.
	places: z.record(z.string(), z.enum(THEME_PROPERTY_PLACES)),
	// The hash of the theme file's format (themeFileFormatHash): a change to it is a release.
	themeFileFormatHash: z.string(),
	// The fingerprint of what the spec package ships (api/scripts/specPackage.ts), so the release
	// notices a change to the spec its lists can't see. Read from files, so only the release
	// command reads it, and the record's test leaves it out.
	specPackageHash: z.string(),
	// Root's and Dark's releases, by theme ID, so T-181 can install each by its ID and version
	// after a deploy.
	platformThemes: z.record(
		themeId,
		z.strictObject({ version, fileHash: z.string(), interface: themeInterface }),
	),
})
export type ReleaseRecord = z.infer<typeof releaseRecord>

/** What themes can use in this release, as a record holds it. */
const namesByKindAndGrammar = releaseRecord.pick({
	names: true,
	deprecated: true,
	grammar: true,
	valueTypes: true,
	tokenDefaults: true,
	places: true,
	themeFileFormatHash: true,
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

/** The hash, in hex, of the theme file's format (themeFileFormat). */
export async function themeFileFormatHash(): Promise<string> {
	const text = canonicalize(themeFileFormat())
	if (text === undefined) throw new Error('A JSON Schema is always JSON')
	return hexDigest('SHA-256', text)
}

// Entries by name, in code-unit order.
const byName = <Value>(entries: readonly (readonly [string, Value])[]): Record<string, Value> =>
	Object.fromEntries(entries.toSorted(([a], [b]) => byCodeUnit(a, b)))

/** What the spec says each kind of token (`shadow`), composite token's part (`shadow.blur`) and
 * spec part (`--sl-gutter`) holds. */
const valueTypes = () =>
	byName<string | null>([
		...Object.entries(TOKEN_KIND_TYPES),
		...Object.entries(COMPOSITE_PART_TYPES).flatMap(([kind, parts]) =>
			Object.entries(parts).map(
				([part, type]) => [compositePartName(kind, part), type] as const,
			),
		),
		...SPEC_PART_TYPES,
	])

export async function themesCanUse(): Promise<ThemesCanUse> {
	return namesByKindAndGrammar.parse({
		names: sortedByKind(RELEASE_NAMES),
		deprecated: sortedByKind(DEPRECATED_NAMES),
		grammar: themeGrammar(),
		valueTypes: valueTypes(),
		tokenDefaults: Object.keys(TOKEN_DEFAULTS).toSorted(),
		places: Object.fromEntries(
			THEME_PROPERTIES.toSorted((a, b) => byCodeUnit(a.name, b.name)).map(
				({ name, place }) => [
					name,
					place,
				],
			),
		),
		themeFileFormatHash: await themeFileFormatHash(),
	})
}

type PlatformThemes = ReleaseRecord['platformThemes']
type PlatformTheme = PlatformThemes[string]

// A platform theme's entry in the record, from its file.
async function platformThemeOf(file: ThemeFile): Promise<PlatformTheme> {
	const { pieces, fileHash } = await themeReleaseOf(file)
	return { version: file.version, fileHash, interface: themeInterfaceOf(pieces) }
}

/** The record's entries for these files of the platform's themes. */
export async function platformThemesOf(files: readonly ThemeFile[]): Promise<PlatformThemes> {
	const entries: PlatformThemes = {}
	for (const file of files) entries[file.id] = await platformThemeOf(file)
	return entries
}

/** This release, as its record holds it, less the spec package's fingerprint, read from files. */
export async function thisRelease(): Promise<Omit<ReleaseRecord, 'specPackageHash'>> {
	return {
		platform: PLATFORM_VERSION,
		spec: SPEC_VERSION,
		lastChangeForThemes: LAST_CHANGE_FOR_THEMES,
		...(await themesCanUse()),
		platformThemes: await platformThemesOf(platformThemeFiles().map(({ file }) => file)),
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
	// The names in both records whose value type changed; one added or removed comes with its name.
	valueTypes: string[]
	defaultsAdded: string[]
	defaultsRemoved: string[]
	// The properties in both whose place is stricter, or looser, than in the last release.
	placesStricter: string[]
	placesLooser: string[]
	format: boolean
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

// The names in both whose type differs.
const typesChanged = (
	last: Readonly<Record<string, string | null>>,
	now: Readonly<Record<string, string | null>>,
) => Object.keys(now).filter((name) => Object.hasOwn(last, name) && last[name] !== now[name])

export function changesForThemes(last: ThemesCanUse, now: ThemesCanUse): ChangesForThemes {
	const ruleNames = new Set([...Object.keys(last.grammar), ...Object.keys(now.grammar)])
	return {
		removed: missing(last.names, now.names),
		added: missing(now.names, last.names),
		deprecated: missing(now.deprecated, last.deprecated),
		undeprecated: missing(last.deprecated, now.deprecated),
		grammar: [...ruleNames].filter((name) => last.grammar[name] !== now.grammar[name]).sort(),
		valueTypes: typesChanged(last.valueTypes, now.valueTypes),
		defaultsAdded: now.tokenDefaults.filter((name) => !last.tokenDefaults.includes(name)),
		defaultsRemoved: last.tokenDefaults.filter((name) => !now.tokenDefaults.includes(name)),
		placesStricter: placesMoved(last.places, now.places, (from, to) => to > from),
		placesLooser: placesMoved(last.places, now.places, (from, to) => to < from),
		format: last.themeFileFormatHash !== now.themeFileFormatHash,
	}
}

const anyNames = (names: NamesOfKinds) => Object.keys(names).length > 0
const anySpecNames = (names: NamesOfKinds) => SPEC_NAME_KINDS.some((kind) => kind in names)
const listed = (names: NamesOfKinds) =>
	Object.entries(names).map(([kind, list]) => `${kind}: ${list.join(', ')}`)

/** Whether a change to css-tree's rules or to the theme file's format takes anything away from what
 * themes can write, or only adds: the maintainer's call, as no check can tell. */
export type AddsOrTakesAway = 'adds' | 'takes-away'
/** The same for a change to the spec package, which may do neither (a wording fixed). */
export type SpecChange = AddsOrTakesAway | 'neither'
const SPEC_CHANGE_LEVELS: Record<SpecChange, Bump> = {
	'takes-away': 'major',
	adds: 'minor',
	neither: 'patch',
}
export type Bump = 'major' | 'minor' | 'patch'
const BUMPS: readonly Bump[] = ['patch', 'minor', 'major']
const atLeast = (a: Bump, b: Bump): Bump => (BUMPS.indexOf(a) >= BUMPS.indexOf(b) ? a : b)
const highest = (a: Bump | undefined, b: Bump | undefined): Bump | undefined =>
	a === undefined ? b : b === undefined ? a : atLeast(a, b)

function raise(from: string, by: Bump | 'release'): string {
	const raised = semver.inc(from, by)
	if (raised === null) throw new Error(`${from} isn't a version`)
	return raised
}

// Sitefreq's or the spec's version after a change of this level. While its major is 0 (until
// launch, T-297) the change raises one level less, as npm's `^` reads 0.x (`^0.1.0` takes no
// 0.2.0): a breaking change the minor, anything else the patch. The real version is semver's raise,
// which ends a pre-release that already covers the change (0.4.0-rc.2 by a patch is 0.4.0). A
// pre-release (T-299, `-rc.N` its only form) is the next rc of a pre-release of that same version,
// or else that version's rc.1.
function raiseSitefreq(from: string, change: Bump, rc: boolean): string {
	const level = semver.major(from) > 0 ? change : change === 'major' ? 'minor' : 'patch'
	const real = raise(from, level)
	if (!rc) return real
	if (!semver.prerelease(from) || real !== raise(from, 'release')) return `${real}-rc.1`
	const next = semver.inc(from, 'prerelease', 'rc')
	if (next === null) throw new Error(`${from} isn't a version`)
	return next
}

// A version as a real release has it: a pre-release's taken to its own version.
const realVersion = (version: string): string =>
	semver.prerelease(version) ? raise(version, 'release') : version

/** The next release's record from the last's and what themes can use now, or why there can't be
 * one; its platform themes are nextPlatformThemes's. From 1.0.0 a name removed must have been
 * deprecated in the last release; removing one, a grammar, value type or format change that takes
 * something away, or a property's place made stricter, is a major of the platform and raises the last
 * change for themes; anything else that changes for themes is at least a minor of it. The spec's version
 * moves only for what the spec states, its names, defaults, places and value types, by the same
 * levels (docs/design-system/changing-the-vocabulary.md, "Removing or changing a name"):
 * css-tree's rules, the platform's kinds of name and the theme file's format are the platform's. A change to the spec package (`specPackageHash`) is the maintainer's
 * to level (`spec`), and moves the spec's version alone: what themes can use is in the record's
 * lists. A word given for a change there isn't is refused. A format that takes something away is a
 * new one, so today's entry in the list of formats (themeFileFormats.ts), begun at `formatSince`,
 * must begin at this release. Major, minor and patch are kinds of change: on 0.x each raises one
 * number less (raiseSitefreq). A pre-release (`rc`, T-299) gives both versions it moves an `-rc.N`;
 * a real release takes a pre-release spec version to its own version though the spec hasn't changed,
 * so a real release ships no package at a pre-release version. */
export function nextRelease(
	last: ReleaseRecord,
	now: ThemesCanUse,
	{
		bump,
		grammar,
		valueTypes,
		format,
		formatSince,
		specPackageHash,
		spec,
		rc = false,
	}: {
		bump: Bump
		grammar?: AddsOrTakesAway
		valueTypes?: AddsOrTakesAway
		format?: AddsOrTakesAway
		formatSince: string
		specPackageHash: string
		spec?: SpecChange
		rc?: boolean
	},
):
	| { record: Omit<ReleaseRecord, 'platformThemes'>; changes: ChangesForThemes }
	| { refused: string[] } {
	const changes = changesForThemes(last, now)
	const refused: string[] = []
	const specKinds = new Set<NameKind>(SPEC_NAME_KINDS)
	for (const kind of NAME_KINDS) {
		const had = new Set(now.names[kind])
		for (const name of now.deprecated[kind])
			if (!had.has(name))
				refused.push(
					`${name} is deprecated, but this release has no ${NAME_KIND_WORDS[kind]} ${name}`,
				)
		// On 0.x, until launch, nobody else's themes or pages need the warning.
		const lastVersion = specKinds.has(kind) ? last.spec : last.platform
		const wasDeprecated = new Set(last.deprecated[kind])
		for (const name of changes.removed[kind] ?? [])
			if (semver.major(lastVersion) > 0 && !wasDeprecated.has(name))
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
	if (changes.format && format === undefined)
		refused.push(
			"The theme file's format changed: say whether it takes something away (--format takes-away) or only adds (--format adds)",
		)
	if (changes.valueTypes.length > 0 && valueTypes === undefined)
		refused.push(
			`What ${changes.valueTypes.join(', ')} hold changed: say whether any takes something away (--value-types takes-away) or they only add (--value-types adds)`,
		)
	const specPackageChanged = specPackageHash !== last.specPackageHash
	if (specPackageChanged && spec === undefined)
		refused.push(
			'The spec package changed: read what changed, and say whether it takes something away (--spec takes-away), adds (--spec adds) or neither (--spec neither)',
		)
	// A word given for a change there isn't would move a version for nothing.
	for (const [given, changed, flag] of [
		[grammar, changes.grammar.length > 0, '--grammar'],
		[format, changes.format, '--format'],
		[valueTypes, changes.valueTypes.length > 0, '--value-types'],
		[spec, specPackageChanged, '--spec'],
	] as const)
		if (given !== undefined && !changed)
			refused.push(`Nothing ${flag} is for changed: leave it out`)
	if (refused.length > 0) return { refused }

	const takesAway =
		anyNames(changes.removed)
		|| grammar === 'takes-away'
		|| valueTypes === 'takes-away'
		|| format === 'takes-away'
		|| changes.placesStricter.length > 0
	const changesThemes =
		takesAway
		|| changes.format
		|| anyNames(changes.added)
		|| anyNames(changes.deprecated)
		|| anyNames(changes.undeprecated)
		|| changes.grammar.length > 0
		|| changes.valueTypes.length > 0
		|| changes.defaultsAdded.length > 0
		|| changes.placesLooser.length > 0
	const forThemes: Bump | undefined = takesAway ? 'major' : changesThemes ? 'minor' : undefined
	const specTakesAway =
		anySpecNames(changes.removed)
		|| valueTypes === 'takes-away'
		|| changes.placesStricter.length > 0
	const specChanges =
		specTakesAway
		|| anySpecNames(changes.added)
		|| anySpecNames(changes.deprecated)
		|| anySpecNames(changes.undeprecated)
		|| changes.valueTypes.length > 0
		|| changes.defaultsAdded.length > 0
		|| changes.placesLooser.length > 0
	const forSpec = highest(
		specTakesAway ? 'major' : specChanges ? 'minor' : undefined,
		specPackageChanged && spec ? SPEC_CHANGE_LEVELS[spec] : undefined,
	)
	const platform = raiseSitefreq(last.platform, forThemes ? atLeast(bump, forThemes) : bump, rc)
	if (changes.format && format === 'takes-away' && formatSince !== platform)
		return {
			refused: [
				`The theme file's format takes something away, so it's a new format from ${platform}, but today's entry in THEME_FILE_FORMATS begins at ${formatSince}: begin it at ${platform}, and add an entry for the files made before`,
			],
		}
	return {
		record: {
			platform,
			spec: forSpec
				? raiseSitefreq(last.spec, forSpec, rc)
				: rc
					? last.spec
					: realVersion(last.spec),
			lastChangeForThemes: takesAway ? platform : last.lastChangeForThemes,
			...now,
			specPackageHash,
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
		...(changes.valueTypes.length > 0
			? [`What these hold changed: ${changes.valueTypes.join(', ')}`]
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
		...(changes.format ? ["The theme file's format changed"] : []),
	]
}

/** The platform's theme files and their record entries after a release (T-224), from the last
 * record's and the next's: when the last change for themes rises, each file states it in
 * `engines` first; each theme's version rises by its releaseLevel from its last entry, or stays its
 * file's with none yet; a child's `parent.versions` is written `^` its parent's new version only
 * when the child changes for a reason of its own or that version leaves its range, as the app
 * writes a child's range when the child is published, not the parent. The files are given a parent
 * before its child. */
export async function nextPlatformThemes(
	last: Pick<ReleaseRecord, 'lastChangeForThemes' | 'platformThemes'>,
	next: Pick<ReleaseRecord, 'lastChangeForThemes'>,
	files: readonly ThemeFile[],
): Promise<{ files: ThemeFile[]; platformThemes: PlatformThemes; changed: string[] }> {
	const rises = next.lastChangeForThemes !== last.lastChangeForThemes
	const nextFiles: ThemeFile[] = []
	const platformThemes: PlatformThemes = {}
	const changed: string[] = []
	for (const given of files) {
		let file: ThemeFile = rises
			? { ...given, engines: { sitefreq: `>=${next.lastChangeForThemes}` } }
			: given
		const before = last.platformThemes[file.id]
		let made = await platformThemeOf(file)
		const { parent } = file
		const parentVersion = parent && platformThemes[parent.id]?.version
		if (parent && !parentVersion && files.some(({ id }) => id === parent.id))
			throw new Error(`${file.name} comes before its parent`)
		const ownChange = before !== undefined && releaseLevel(before, made) !== 'none'
		if (
			parent
			&& parentVersion
			&& (ownChange || !semver.satisfies(parentVersion, parent.versions))
		) {
			file = { ...file, parent: { ...parent, versions: `^${parentVersion}` } }
			made = await platformThemeOf(file)
		}
		const level = before ? releaseLevel(before, made) : 'none'
		const version = !before
			? file.version
			: level === 'none'
				? before.version
				: raise(before.version, level)
		if (version !== given.version) changed.push(`${file.name}: ${given.version} → ${version}`)
		file = { ...file, version }
		nextFiles.push(file)
		platformThemes[file.id] = { ...made, version }
	}
	return { files: nextFiles, platformThemes, changed }
}
