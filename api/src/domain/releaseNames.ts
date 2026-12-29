// The names a theme can use, by kind (T-206): this release's, from the design system's lists,
// css-tree's and mdn-data's (themeValues.ts) and highlight.js's (css/codeColours.ts). The one list of kinds: the release record holds each
// (releaseRecord.ts), and a name of any kind removed raises the last version that changed what
// themes can use.
import {
	DEPRECATED_ELEMENTS,
	DEPRECATED_PSEUDO_ELEMENTS,
	PSEUDO_ELEMENTS_WITH_A_THEME_LOOK,
	RULE_ELEMENTS,
} from '@sitefreq/design-system/elements'
import {
	DEPRECATED_PROPERTIES,
	DEPRECATED_SPEC_PARTS,
	SPEC_PARTS,
	THEME_PROPERTIES,
} from '@sitefreq/design-system/themeProperties'
import {
	COMPOSITE_PARTS,
	DEPRECATED_COMPOSITE_PARTS,
	TOKENS_IN_FULL,
} from '@sitefreq/design-system/tokens'
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import { CODE_SCHEME_NAMES } from './css/codeColours.js'
import { COLOUR_SPACES, CSS_TYPE_NAMES, THEME_FUNCTIONS, THEME_UNITS } from './themeValues.js'

// The kinds of the spec's names, one for each of its lists.
export const SPEC_NAME_KINDS = [
	'class',
	'token',
	'property',
	'element',
	'specPart',
	'decoration',
	'compositePart',
] as const
type SpecNameKind = (typeof SPEC_NAME_KINDS)[number]

// The kinds the platform adds to the spec's: what css-tree and mdn-data name, and highlight.js's
// colour schemes for code.
const PLATFORM_NAME_KINDS = [
	'unit',
	'colourSpace',
	'function',
	'partType',
	'codeScheme',
] as const
export const NAME_KINDS = [...SPEC_NAME_KINDS, ...PLATFORM_NAME_KINDS] as const
export type NameKind = (typeof NAME_KINDS)[number]
type PlatformNameKind = (typeof PLATFORM_NAME_KINDS)[number]

// A composite token's part by its token's kind and its own name: `shadow.blur`.
export const compositePartName = (tokenKind: string, part: string) => `${tokenKind}.${part}`

/** This release's names of each kind, in the order their lists give them. */
export const RELEASE_NAMES: Readonly<Record<NameKind, readonly string[]>> = {
	class: VOCABULARY.map(({ name }) => name),
	token: TOKENS_IN_FULL.map(({ name }) => name),
	property: THEME_PROPERTIES.map(({ name }) => name),
	element: RULE_ELEMENTS,
	specPart: SPEC_PARTS,
	decoration: PSEUDO_ELEMENTS_WITH_A_THEME_LOOK,
	compositePart: Object.entries(COMPOSITE_PARTS).flatMap(([kind, parts]) =>
		parts.map((part) => compositePartName(kind, part)),
	),
	unit: THEME_UNITS,
	colourSpace: COLOUR_SPACES,
	function: THEME_FUNCTIONS,
	partType: CSS_TYPE_NAMES,
	codeScheme: CODE_SCHEME_NAMES,
}

/** Each kind as a message names it: "This release of Sitefreq has no colour space foo". */
export const NAME_KIND_WORDS: Readonly<Record<NameKind, string>> = {
	class: 'class',
	token: 'token',
	property: 'property',
	element: 'element',
	specPart: "spec's part",
	decoration: 'decoration',
	compositePart: "composite token's part",
	unit: 'unit',
	colourSpace: 'colour space',
	function: 'function',
	partType: 'type for a part',
	codeScheme: 'code colours',
}

// The spec's deprecated names, from the marks in its lists: on each class's and semantic token's
// entry, and beside each list of plain names. Each still works for at least one release before a
// later major removes it, as semver's FAQ advises: every build warns about each use, the editor
// stops offering it, and the published schema marks it with JSON Schema's `deprecated`.
const DEPRECATED_SPEC_NAMES: Record<SpecNameKind, readonly string[]> = {
	class: VOCABULARY.filter(({ deprecated }) => deprecated === true).map(({ name }) => name),
	token: TOKENS_IN_FULL.filter(({ deprecated }) => deprecated).map(({ name }) => name),
	property: DEPRECATED_PROPERTIES,
	element: DEPRECATED_ELEMENTS,
	specPart: DEPRECATED_SPEC_PARTS,
	decoration: DEPRECATED_PSEUDO_ELEMENTS,
	compositePart: DEPRECATED_COMPOSITE_PARTS,
}

// The platform's own deprecated names: of a kind another library names, which can't carry a mark,
// deprecated from 1.0.0 before an update that removes them, as the spec's are.
const DEPRECATED_PLATFORM_NAMES: Record<PlatformNameKind, readonly string[]> = {
	unit: [],
	colourSpace: [],
	function: [],
	partType: [],
	codeScheme: [],
}

/** This release's deprecated names of each kind: still had, and warned about. */
export const DEPRECATED_NAMES: Readonly<Record<NameKind, readonly string[]>> = {
	...DEPRECATED_SPEC_NAMES,
	...DEPRECATED_PLATFORM_NAMES,
}

/** What a build does with a piece naming a name this release hasn't, by the name's kind (T-206).
 * Kept: written as stored, for the browser to read or drop, as it would anyway. Left out, at the
 * smallest level that holds it: what Sitefreq writes from what the spec says of the name, so it
 * can't write it. A deprecated name is always kept, with its warning. */
export const OUTCOME_OF_A_NAME_THE_RELEASE_HASNT = {
	// Its place in the cascade.
	class: 'leftOut',
	// How a read of it is written.
	token: 'leftOut',
	// Whether it stays on its own box.
	specPart: 'leftOut',
	// The line that gives a decoration its box's parts.
	decoration: 'leftOut',
	// Its composite token's shape.
	compositePart: 'leftOut',
	// Its colours.
	codeScheme: 'leftOut',
	property: 'kept',
	element: 'kept',
	unit: 'kept',
	colourSpace: 'kept',
	function: 'kept',
	// Never written.
	partType: 'kept',
} as const satisfies Record<NameKind, 'kept' | 'leftOut'>

/** What's said of a name this release hasn't, wherever it's checked. */
export const releaseHasNo = (kind: NameKind, name: string) =>
	`This release of Sitefreq has no ${NAME_KIND_WORDS[kind]} ${name}`

/** What a release says of a name of a kind. */
export type ReleaseSays = (kind: NameKind, name: string) => 'has' | 'deprecated' | 'hasNot'

/** What a release says of a name, from its names and its deprecated names: it has it, has it
 * deprecated, or hasn't it. */
export function releaseAnswers(
	names: Readonly<Record<NameKind, readonly string[]>>,
	deprecatedNames: Readonly<Record<NameKind, readonly string[]>>,
): ReleaseSays {
	const has = new Map(NAME_KINDS.map((kind) => [kind, new Set(names[kind])]))
	const deprecated = new Map(NAME_KINDS.map((kind) => [kind, new Set(deprecatedNames[kind])]))
	return (kind, name) => {
		if (!has.get(kind)?.has(name)) return 'hasNot'
		return deprecated.get(kind)?.has(name) ? 'deprecated' : 'has'
	}
}

/** What this release says of a name. */
export const releaseSays = releaseAnswers(RELEASE_NAMES, DEPRECATED_NAMES)

/** What this release, or the names given, says of a name a theme uses, if anything: it's
 * deprecated, or it hasn't it. */
export interface NameIssue {
	is: 'deprecated' | 'hasNot'
	kind: NameKind
	message: string
}

export function nameIssue(
	kind: NameKind,
	name: string,
	saysOf: ReleaseSays = releaseSays,
): NameIssue | undefined {
	const says = saysOf(kind, name)
	if (says === 'has') return undefined
	return {
		is: says,
		kind,
		message:
			says === 'deprecated'
				? `The ${NAME_KIND_WORDS[kind]} ${name} is deprecated: a later release removes it`
				: releaseHasNo(kind, name),
	}
}
