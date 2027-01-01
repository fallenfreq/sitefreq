// A theme file: T-185's tables written out with names instead of database ids (T-179, "Theme
// files", its format). This checks its shape and the names it uses; the install checks the rest
// (T-180): references that resolve, each value against its property's grammar, types that match,
// the same shape twice. The published JSON Schema and the code's types are made from it.
import { COMPOSITE_PARTS, findToken } from '@sitefreq/design-system/tokens'
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import { z } from 'zod'
import { COLOR_SCHEMES } from '../schemas/theme.js'
import { CLASS_AND_PART_NAME as NAME } from './classAndPartName.js'
import { CODE_COLOUR_MEANINGS } from './css/codeColours.js'
import {
	DEPRECATED_NAMES,
	type NameIssue,
	type NameKind,
	RELEASE_NAMES,
	type ReleaseSays,
	compositePartName,
	nameIssue,
	releaseAnswers,
	releaseHasNo,
	releaseSays,
} from './releaseNames.js'
import { shownName } from './shownName.js'
import {
	COLOUR_FUNCTIONS,
	MOST_VALUE_PIECES,
	NAMED_COLOURS,
	THEME_KEYWORDS,
	namesInCssType,
} from './themeValues.js'

// The state classes an element wears all the time, whose browser state says when they apply: the
// only ones a rule in any state changes.
const ALWAYS_WORN_STATES = VOCABULARY.filter((entry) => entry.pseudo !== undefined).map(
	({ name }) => name,
)

// ─── Checks JSON Schema can say too ──────────────────────────────────────
// Each carries JSON Schema's words for it, so the published schema refuses what this does and a
// code editor flags it as the file is written. The ones not said there are marked where they are.

const eachOnce = <List extends z.ZodArray<z.ZodType<string>>>(list: List, message: string) =>
	list
		.refine((items) => new Set(items).size === items.length, message)
		.meta({ uniqueItems: true })
const notEmpty = <Map extends z.ZodType<object>>(map: Map) =>
	map
		.refine((entries) => Object.keys(entries).length > 0, 'An empty map is left out')
		.meta({ minProperties: 1 })

// A rule between an object's keys, by which of them are written.
interface KeysRule<Key extends string> {
	holds: (written: object) => boolean
	message: string
	path?: Key[]
	jsonSchema: z.core.JSONSchema.JSONSchema
}
const atMostOne = <const Key extends string>(
	keys: readonly Key[],
	message: string,
): KeysRule<Key> => ({
	holds: (written) => keys.filter((key) => key in written).length <= 1,
	message,
	jsonSchema: {
		not: {
			anyOf: keys.flatMap((key, at) =>
				keys.slice(at + 1).map((other) => ({ required: [key, other] })),
			),
		},
	},
})
const atLeastOne = <const Key extends string>(
	keys: readonly Key[],
	message: string,
): KeysRule<Key> => ({
	holds: (written) => keys.some((key) => key in written),
	message,
	jsonSchema: { anyOf: keys.map((key) => ({ required: [key] })) },
})
const needs = <const Key extends string>(
	key: Key,
	needed: Key,
	message: string,
): KeysRule<Key> => ({
	holds: (written) => !(key in written) || needed in written,
	message,
	path: [needed],
	jsonSchema: { dependentRequired: { [key]: [needed] } },
})
const withKeysRules = <Shape extends z.core.$ZodShape>(
	object: z.ZodObject<Shape, z.core.$strict>,
	rules: KeysRule<keyof Shape & string>[],
) =>
	object
		.superRefine((written, context) => {
			for (const { holds, message, path = [] } of rules)
				if (!holds(written)) context.addIssue({ code: 'custom', message, path })
		})
		.meta({ allOf: rules.map(({ jsonSchema }) => jsonSchema) })

// The most characters each text may have: its column's length (schemas/theme.ts), so a file that
// passes here is never refused for a length as it's stored.
const LONGEST = {
	themeName: 64,
	class: 64,
	author: 64,
	version: 32,
	partName: 128,
	partLabel: 128,
	partType: 256,
}

// Versions as semver writes them, MAJOR.MINOR.PATCH: patterns, not semver's check, so the published
// schema holds them; the release record's too. Each number has at most 15 digits, as semver can't
// compare a larger one.
const NUMBER = String.raw`(?:0|[1-9]\d{0,14})`
// Sitefreq's and the spec's, 0.x until launch (T-297), or a pre-release of one in its only form,
// `-rc.N` from 1 (T-299), which the release command writes.
const SITEFREQ_VERSION = String.raw`${NUMBER}\.${NUMBER}\.${NUMBER}(?:-rc\.[1-9]\d{0,14})?`
export const sitefreqVersion = z
	.string()
	.regex(
		new RegExp(`^${SITEFREQ_VERSION}$`),
		'A Sitefreq version: MAJOR.MINOR.PATCH, or a pre-release of one: MAJOR.MINOR.PATCH-rc.N',
	)
// A theme's release, from 1.0.0: a child names its parent's releases with `^`, which npm reads
// differently on 0.x (T-204).
const RELEASE_VERSION = String.raw`[1-9]\d{0,14}\.${NUMBER}\.${NUMBER}`
export const releaseVersion = z
	.string()
	.regex(new RegExp(`^${RELEASE_VERSION}$`), 'A release version: MAJOR.MINOR.PATCH, from 1.0.0')
// The one form of the Sitefreq versions a theme works on (T-206): `>=` the version it was made on.
const SITEFREQ_RANGE = new RegExp(`^>=(${SITEFREQ_VERSION})$`)
/** The Sitefreq version a theme was made on, from the versions it says it works on; none when
 * they aren't in their one form, as semver reads others (`*`, `<4`) as made on 0.0.0. */
export const madeOnSitefreq = (range: string): string | undefined => SITEFREQ_RANGE.exec(range)?.[1]
// The one form of the parent's versions a child works with, as the app writes it (T-224): `^` a
// release of the parent.
const PARENT_VERSIONS = new RegExp(String.raw`^\^${RELEASE_VERSION}$`)
// A store account's name, as npm's and VS Code's publisher names: lower-case letters and digits,
// with hyphens between.
const AUTHOR = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
/** A theme's ID: a UUID in lower case, its one written form, as IDs are compared as text. */
export const themeId = z.uuid().lowercase('An ID is written in lower case')
const note = z
	.string()
	.min(1)
	.meta({ description: 'Why it is as it is: for the people who keep the theme' })

// ─── Names ───────────────────────────────────────────────────────────────
// A name is checked in two steps: its shape, then whether this release has it (releaseNames.ts). A
// name of the right shape the release hasn't is an issue at its path that doesn't stop the parse,
// so every one is found and the rule and file checks still run; a wrong shape stops there. Install
// and the editor refuse on either step; a build reads a stored piece by its shape alone and decides
// what a name the release hasn't means for it (T-206). The published schema lists the release's
// names, as a code editor offers them (themeFileJsonSchema).

// The kinds a name is one piece of text of, each with its shape.
const NAME_SHAPES = {
	class: NAME,
	element: /^[a-z][a-z0-9]*$/,
	decoration: NAME,
	property: NAME,
	token: /^--sf-[a-z0-9]+(?:[-_][a-z0-9]+)*$/,
	specPart: /^--[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/,
	unit: /^(?:%|[a-zA-Z]+)$/,
	colourSpace: NAME,
	codeScheme: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
	// Any case, so `URL()` is found for what it is.
	function: /^[a-zA-Z][a-zA-Z0-9-]*$/,
} satisfies Partial<Record<NameKind, RegExp>>
type TextNameKind = keyof typeof NAME_SHAPES
export { NAME_SHAPES as THEME_NAME_SHAPES }

// The schemas that stand for a kind's names, for the published schema to list them.
const namesOfKind = new WeakMap<z.core.$ZodType, TextNameKind>()
const listsNames = <Schema extends z.ZodType>(kind: TextNameKind, schema: Schema) => {
	namesOfKind.set(schema, kind)
	return schema
}

// A name's shape only: a map's key (the map checks the release, releaseKeyed) and a name in a value
// (the value's walk does, findingIssue).
const nameShape = (kind: TextNameKind, meta?: z.core.GlobalMeta) => {
	const shape = z.string().regex(NAME_SHAPES[kind])
	return listsNames(kind, meta ? shape.meta(meta) : shape)
}

// ─── A value ─────────────────────────────────────────────────────────────
// CSS's own value as css-tree reads it: one piece, or a run of pieces in order, where CSS's
// separators (comma, slash, the maths signs) are pieces of the run. Each piece is one of css-tree's,
// written in the format's own forms, and the format's reads take the place of `var()`. Its names are
// checked by their shapes here, and the rest by the value's walk (valueFindings).
//
// A piece's description sits on its own key, never on the piece: a code editor shows the
// description of what a key's value matches in place of the key's own.

const NUMBERS_ONLY = 'A colour made only of numbers is written as a colour object'

// ─── A value in no form ──────────────────────────────────────────────────
// A value that fits none of a union's forms is told the form it meant and that form's reasons alone,
// as better-ajv-errors does for JSON Schema (owner, 2026-12-16), not zod's bare "Invalid input":
// the forms that take its kind (a list, an object, or a word or number); of those, the one whose
// own key it has (`function`, `unit`, `colorSpace`: keys no other of them has); or else the one
// that isn't itself an object or a list of objects (a token's plain value beside a shadow). Read
// off the forms themselves, so a new form needs nothing here. With no one form meant, zod's own
// message stays. A limit: zod lets a union's message say only what, not where, so a reason inside
// the value says its place within it (`args.0: …`) at the value's own place.

type InputKind = 'list' | 'object' | 'other'
const kindOf = (input: unknown): InputKind =>
	Array.isArray(input) ? 'list' : typeof input === 'object' && input !== null ? 'object' : 'other'

function takes(form: z.core.$ZodType, kind: InputKind): boolean {
	if (form instanceof z.ZodUnion) return form.options.some((option) => takes(option, kind))
	if (form instanceof z.ZodArray) return kind === 'list'
	if (form instanceof z.ZodObject) return kind === 'object'
	return kind === 'other'
}

// The keys of an object form, or of a list form's objects.
function keysOf(form: z.core.$ZodType, kind: InputKind): string[] {
	const object = kind === 'list' && form instanceof z.ZodArray ? form.element : form
	return object instanceof z.ZodObject ? Object.keys(object.shape) : []
}

// The keys of what was given: an object's, or those of a list's objects.
function keysGiven(input: unknown): Set<string> {
	const objects = Array.isArray(input) ? input : [input]
	return new Set(
		objects.flatMap((item: unknown) =>
			typeof item === 'object' && item !== null ? Object.keys(item) : [],
		),
	)
}

function formMeant(
	forms: readonly z.core.$ZodType[],
	input: unknown,
): { at: number; key?: string } | undefined {
	const kind = kindOf(input)
	const taking = [...forms.entries()].filter(([, form]) => takes(form, kind))
	const [only] = taking
	if (taking.length === 1 && only) return { at: only[0] }
	const given = keysGiven(input)
	const ownKeyGiven = taking.flatMap(([at, form]) => {
		const others = new Set(
			taking.filter(([other]) => other !== at).flatMap(([, other]) => keysOf(other, kind)),
		)
		const key = keysOf(form, kind).find((name) => !others.has(name) && given.has(name))
		return key === undefined ? [] : [{ at, key }]
	})
	if (ownKeyGiven.length > 0) return ownKeyGiven.length === 1 ? ownKeyGiven[0] : undefined
	const keyless = taking.filter(([, form]) => keysOf(form, kind).length === 0)
	const [onlyKeyless] = keyless
	return keyless.length === 1 && onlyKeyless ? { at: onlyKeyless[0] } : undefined
}

// zod's message for a union, given as its `error`: the union's own forms are read off the issue.
const sayFormMeant = (issue: z.core.$ZodRawIssue): string | undefined => {
	if (issue.code !== 'invalid_union' || !(issue.inst instanceof z.ZodUnion)) return undefined
	// A key the form needs, left out: zod's wording for any other.
	if (issue.input === undefined) return 'Invalid input: expected a value, received undefined'
	const forms = issue.inst.options
	const meant = formMeant(forms, issue.input)
	const reasons = meant && issue.errors[meant.at]
	if (!meant || !reasons || reasons.length === 0) return undefined
	const said = reasons
		.map(({ path, message }) => (path.length ? `${path.join('.')}: ${message}` : message))
		.join('; ')
	return meant.key === undefined ? said : `Read by its "${meant.key}" key: ${said}`
}

const number = z.number()
const withUnit = z.strictObject({
	value: z.number(),
	unit: nameShape('unit', {
		description: 'A number with a unit, `0` too for a length or a time',
	}),
})
const colour = z.strictObject({
	colorSpace: nameShape('colourSpace', {
		description:
			"A colour made only of numbers, in the W3C design tokens format's form; never hex, a colour's name or a colour function of numbers",
	}),
	components: z.tuple([
		z.union([z.number(), z.literal('none')]),
		z.union([z.number(), z.literal('none')]),
		z.union([z.number(), z.literal('none')]),
	]),
	alpha: z.number().min(0).max(1),
})
const text = z.strictObject({
	text: z.string().meta({ description: "Text: a decoration's content, or a font's name" }),
})
const keyword = z
	.string()
	.regex(NAME)
	.meta({ examples: [...THEME_KEYWORDS] })
	.refine((word) => !NAMED_COLOURS.includes(word), NUMBERS_ONLY)
	.meta({ not: { enum: [...NAMED_COLOURS] } })
const separator = z.enum([',', '/', '+', '-', '*'])
const readsToken = z.strictObject({
	token: nameShape('token', { description: "Reads one of the spec's tokens" }),
	// Said in the published schema by `rolesJsonSchema`, as the shapes are defined after it.
	role: z
		.string()
		.regex(/^[a-z][a-zA-Z]*$/)
		.optional()
		.meta({ description: 'One part of a composite token, by its W3C name: `color`' }),
})
const readsPart = z.strictObject({
	part: z
		.string()
		.max(LONGEST.partName)
		.regex(NAME)
		.meta({ description: "Reads one of this theme's parts" }),
})
const readsParentPart = z.strictObject({
	parentPart: z
		.string()
		.max(LONGEST.partName)
		.regex(NAME)
		.meta({ description: "Reads one of the parent theme's parts" }),
})
const readsSpecPart = z.strictObject({
	specPart: nameShape('specPart', { description: "Reads one of the spec's parts" }),
})
// Sitefreq's own, not the spec's: code's colours are the scheme's (`codeColors`), by what each is for.
const readsCodeColour = z.strictObject({
	codeColor: z.enum(CODE_COLOUR_MEANINGS).meta({
		description:
			"Reads a colour of the theme's code colours (`codeColors`), by what it's for: `background`, code's background",
	}),
})

const callsFunction = z.strictObject({
	function: nameShape('function', {
		description: 'A CSS function, by its name without brackets',
	}),
	get args(): z.ZodArray<typeof piece> {
		return z.array(piece).min(1).meta({ description: 'What the function is given' })
	},
})
const group = z.strictObject({
	get group(): z.ZodArray<typeof piece> {
		return z.array(piece).min(1).meta({ description: 'Brackets in maths' })
	},
})
const firstSet = z.strictObject({
	get firstSet(): z.ZodArray<typeof value> {
		return z.array(value).min(2).meta({ description: 'The first of these that is set' })
	},
})

const piece = z
	.union(
		[
			number,
			withUnit,
			colour,
			text,
			keyword,
			separator,
			readsToken,
			readsPart,
			readsParentPart,
			readsSpecPart,
			readsCodeColour,
			callsFunction,
			group,
			firstSet,
		],
		{ error: sayFormMeant },
	)
	.meta({ id: 'piece' })
const value = z.union([piece, z.array(piece).min(2)], { error: sayFormMeant }).meta({ id: 'value' })

// A shadow token's value: the W3C format's shadow, or a list of them.
const shadow = z.strictObject({
	color: value,
	offsetX: value,
	offsetY: value,
	blur: value,
	spread: value,
	inset: z.literal(true).optional(),
} satisfies Record<(typeof COMPOSITE_PARTS.shadow)[number], z.ZodType>)
const tokenValue = z.union([value, shadow, z.array(shadow).min(2)], { error: sayFormMeant })

// A composite value's shape, by the kind of token that holds it: its pieces are the shape's keys,
// which a token read's role names and the stylesheet writes one by one. A new composite shape
// needs its parts in COMPOSITE_PARTS and its line here.
const COMPOSITE_SHAPES = { shadow } satisfies Record<keyof typeof COMPOSITE_PARTS, z.ZodObject>
type CompositeKind = keyof typeof COMPOSITE_SHAPES
const isCompositeKind = (kind: string): kind is CompositeKind => kind in COMPOSITE_SHAPES

// The shape of a token's value when it is composite.
export function compositeShapeOf(token: string) {
	const kind = findToken(token)?.kind
	return kind === undefined || !isCompositeKind(kind) ? undefined : COMPOSITE_SHAPES[kind]
}
/** A composite token's parts (`color`, `blur` …); none for any other. */
export const piecesOfToken = (token: string): string[] =>
	compositeShapeOf(token)?.keyof().options ?? []

// The role check in JSON Schema's words: no role, or one of the pieces of its token's shape.
const rolesJsonSchema = (): z.core.JSONSchema.JSONSchema => ({
	anyOf: [
		{ not: { required: ['role'] } },
		...Object.values(COMPOSITE_SHAPES).map((shape) => ({
			properties: {
				token: {
					enum: RELEASE_NAMES.token.filter((name) => compositeShapeOf(name) === shape),
				},
				role: { enum: shape.keyof().options },
			},
		})),
	],
})

export type ThemeValue = z.infer<typeof value>
export type ThemeTokenValue = z.infer<typeof tokenValue>
type ThemePiece = z.infer<typeof piece>
type Shadow = z.infer<typeof shadow>

// ─── A value's walk ──────────────────────────────────────────────────────
// What a value holds that its shape doesn't settle, each at its path in the value: every name
// (whether the release has it is the reader's question), what would load from elsewhere, and a
// colour function given only numbers. The theme file's checks and every build walk a value this
// way, so a new kind of piece isn't handled until it's handled here: the walk doesn't compile.

type Path = (string | number)[]
export type ValueFinding =
	| {
			found: 'name'
			kind: 'token' | 'specPart' | 'unit' | 'colourSpace' | 'function'
			name: string
			path: Path
	  }
	// A read of a composite token's part, by the token's kind: `shadow.blur`.
	| { found: 'role'; token: string; role: string; path: Path }
	// A read of the theme's own part, or its parent's.
	| { found: 'partRead'; whose: 'own' | 'parent'; name: string; path: Path }
	| { found: 'loadsFromElsewhere'; what: string; path: Path }
	| { found: 'numbersOnly'; path: Path }

// Never written: a theme loads nothing from another address (another site would see every
// visitor), so these are refused wherever they are, in any case. `image()` and `image-set()` take
// an address as text too, so what's given straight to them can't be text or a read, whose text
// the browser fills in (a colour in `image()` is a gradient instead).
const LOADS_FROM_ELSEWHERE = new Set(['url', 'src'])
const TAKES_AN_ADDRESS_AS_TEXT = new Set(['image', 'image-set'])

// What a function that takes an address as text can't be given: text, or a read of any kind.
function couldBeAnAddress(arg: ThemePiece): 'text' | 'read' | undefined {
	if (typeof arg !== 'object') return undefined
	if ('text' in arg) return 'text'
	if (
		'part' in arg
		|| 'parentPart' in arg
		|| 'token' in arg
		|| 'specPart' in arg
		|| 'codeColor' in arg
	)
		return 'read'
	if ('firstSet' in arg) return 'read'
	if ('group' in arg) {
		const inner = arg.group.map(couldBeAnAddress)
		return inner.includes('text') ? 'text' : inner.includes('read') ? 'read' : undefined
	}
	return undefined
}

// What a colour function is given when it's given only numbers: nothing it reads, works out or
// starts `from`.
const isNumbersOnly = (arg: ThemePiece) =>
	typeof arg === 'number'
	|| (typeof arg === 'string' && arg !== 'from')
	|| (typeof arg === 'object' && 'unit' in arg)

function* pieceFindings(piece: ThemePiece, path: Path): Generator<ValueFinding> {
	if (typeof piece === 'number' || typeof piece === 'string') return
	if ('unit' in piece) {
		yield { found: 'name', kind: 'unit', name: piece.unit, path: [...path, 'unit'] }
		return
	}
	if ('colorSpace' in piece) {
		yield {
			found: 'name',
			kind: 'colourSpace',
			name: piece.colorSpace,
			path: [...path, 'colorSpace'],
		}
		return
	}
	if ('text' in piece) return
	if ('part' in piece) {
		yield { found: 'partRead', whose: 'own', name: piece.part, path }
		return
	}
	if ('parentPart' in piece) {
		yield { found: 'partRead', whose: 'parent', name: piece.parentPart, path }
		return
	}
	if ('token' in piece) {
		yield { found: 'name', kind: 'token', name: piece.token, path: [...path, 'token'] }
		if (piece.role !== undefined)
			yield { found: 'role', token: piece.token, role: piece.role, path: [...path, 'role'] }
		return
	}
	if ('specPart' in piece) {
		yield { found: 'name', kind: 'specPart', name: piece.specPart, path: [...path, 'specPart'] }
		return
	}
	// Its meanings are the format's own, checked by its shape.
	if ('codeColor' in piece) return
	if ('function' in piece) {
		const called = piece.function.toLowerCase()
		if (LOADS_FROM_ELSEWHERE.has(called))
			yield {
				found: 'loadsFromElsewhere',
				what: `${piece.function}()`,
				path: [...path, 'function'],
			}
		else
			yield {
				found: 'name',
				kind: 'function',
				name: piece.function,
				path: [...path, 'function'],
			}
		for (const [at, arg] of piece.args.entries()) {
			const address = TAKES_AN_ADDRESS_AS_TEXT.has(called) ? couldBeAnAddress(arg) : undefined
			if (address)
				yield {
					found: 'loadsFromElsewhere',
					what:
						address === 'text'
							? `an address as text in ${piece.function}()`
							: `a read in ${piece.function}(), which could hold an address`,
					path: [...path, 'args', at],
				}
			yield* pieceFindings(arg, [...path, 'args', at])
		}
		if (COLOUR_FUNCTIONS.includes(called) && piece.args.every(isNumbersOnly))
			yield { found: 'numbersOnly', path }
		return
	}
	if ('group' in piece) {
		for (const [at, inner] of piece.group.entries())
			yield* pieceFindings(inner, [...path, 'group', at])
		return
	}
	if ('firstSet' in piece) {
		for (const [at, choice] of piece.firstSet.entries())
			yield* valueFindings(choice, [...path, 'firstSet', at])
		return
	}
	piece satisfies never
}

export function* valueFindings(given: ThemeValue, path: Path = []): Generator<ValueFinding> {
	if (!Array.isArray(given)) {
		yield* pieceFindings(given, path)
		return
	}
	for (const [at, inner] of given.entries()) yield* pieceFindings(inner, [...path, at])
}

const isShadow = (given: ThemeTokenValue | ThemePiece): given is Shadow =>
	typeof given === 'object' && !Array.isArray(given) && 'offsetX' in given

// Each of a shadow's pieces that's a value: `inset` is a flag.
function* shadowFindings(given: Shadow, path: Path): Generator<ValueFinding> {
	for (const [name, inner] of Object.entries(given))
		if (inner !== true && inner !== undefined) yield* valueFindings(inner, [...path, name])
}

export function* tokenValueFindings(
	given: ThemeTokenValue,
	path: Path = [],
): Generator<ValueFinding> {
	if (isShadow(given)) {
		yield* shadowFindings(given, path)
		return
	}
	if (!Array.isArray(given)) {
		yield* pieceFindings(given, path)
		return
	}
	for (let at = 0; at < given.length; at++) {
		const inner = given[at]
		if (inner === undefined) continue
		if (isShadow(inner)) yield* shadowFindings(inner, [...path, at])
		else yield* pieceFindings(inner, [...path, at])
	}
}

/** What this release says of something a theme holds, in one wording for the file's check and the
 * build: what would load from elsewhere, a colour function given only numbers, a part's type not in
 * CSS's notation, or a name it hasn't or has deprecated. The file's check refuses all but a
 * deprecated name; the build keeps or leaves out by kind (stylesheetBuilder.ts). */
export type ReleaseIssue =
	{ is: 'loadsFromElsewhere' | 'numbersOnly' | 'notCssType'; message: string } | NameIssue

/** What this release, or the names given, says of one thing a value's walk found, if anything. A
 * role its token hasn't is a composite token's part this release hasn't. */
export function findingIssue(
	finding: ValueFinding,
	says: ReleaseSays = releaseSays,
): ReleaseIssue | undefined {
	if (finding.found === 'loadsFromElsewhere')
		return {
			is: 'loadsFromElsewhere',
			message: `A theme loads nothing from elsewhere: ${finding.what}`,
		}
	if (finding.found === 'numbersOnly') return { is: 'numbersOnly', message: NUMBERS_ONLY }
	if (finding.found === 'name') return nameIssue(finding.kind, finding.name, says)
	if (finding.found === 'partRead') return undefined
	const kind = findToken(finding.token)?.kind
	// A token the release hasn't is found as a name.
	if (kind === undefined) return undefined
	const issue = nameIssue('compositePart', compositePartName(kind, finding.role), says)
	if (issue?.is !== 'hasNot') return issue
	const pieces = piecesOfToken(finding.token)
	return {
		...issue,
		message:
			pieces.length === 0
				? `${finding.token} has no pieces to read`
				: `${issue.message}: ${finding.token}'s pieces are ${pieces.join(', ')}`,
	}
}

const PART_TYPE_NOT_CSS = `Its type isn't in CSS's notation, naming types and properties CSS has, or it takes a value of over ${MOST_VALUE_PIECES} pieces`

/** What this release, or the names given, says of a part's type: that it isn't in CSS's notation, or of each name it
 * uses that it hasn't or has deprecated. */
export function partTypeIssues(type: string, says: ReleaseSays = releaseSays): ReleaseIssue[] {
	const names = namesInCssType(type)
	if (names === undefined) return [{ is: 'notCssType', message: PART_TYPE_NOT_CSS }]
	return names.flatMap((name) => nameIssue('partType', name, says) ?? [])
}

// ─── The safety limit ────────────────────────────────────────────────────
// Against broken or hostile files, not a design rule (T-185): Root's deepest value has 5 levels,
// its largest 73. Every word, number, separator, read and function is a piece; a function's
// arguments, brackets and each "first that's set" choice are a level deeper. Counted in a loop
// before the value's schema reads it, as that schema and every walk of a value recurse, so a deep
// enough value would stop them before any check could say so. It goes where the schema goes: into
// arguments, brackets, choices and a shadow's pieces (the schema refuses a list inside a list
// without reading it).

const VALUE_SAFETY_LIMIT = { levels: 8, pieces: MOST_VALUE_PIECES }
const NESTS = ['args', 'group', 'firstSet']

// The value's levels and pieces, as far as needed to say it's over the limit.
function valueSize(given: unknown): { levels: number; pieces: number } {
	let levels = 0
	let pieces = 0
	const left: { at: unknown; level: number }[] = [{ at: given, level: 1 }]
	for (let next = left.pop(); next; next = left.pop()) {
		const { at, level } = next
		levels = Math.max(levels, level)
		if (levels > VALUE_SAFETY_LIMIT.levels || pieces > VALUE_SAFETY_LIMIT.pieces) break
		if (Array.isArray(at)) {
			for (const item of at) left.push({ at: item, level })
			continue
		}
		if (typeof at !== 'object' || at === null) {
			pieces++
			continue
		}
		const fields = new Map<string, unknown>(Object.entries(at))
		const shadowPieces = COMPOSITE_PARTS.shadow.filter((name) => fields.has(name))
		// Brackets, choices and a shadow hold pieces; they aren't pieces themselves.
		if (shadowPieces.length === 0 && !fields.has('group') && !fields.has('firstSet')) pieces++
		for (const name of shadowPieces) left.push({ at: fields.get(name), level })
		for (const name of NESTS) {
			const inner = fields.get(name)
			if (Array.isArray(inner))
				for (const item of inner) left.push({ at: item, level: level + 1 })
		}
	}
	return { levels, pieces }
}

// The value's schema, run only on a value within the limit.
const withinSafetyLimit = <V extends z.ZodType>(of: V) =>
	z.preprocess((given, context) => {
		const { levels, pieces } = valueSize(given)
		if (levels > VALUE_SAFETY_LIMIT.levels || pieces > VALUE_SAFETY_LIMIT.pieces)
			context.addIssue({
				code: 'custom',
				message: `A value has at most ${VALUE_SAFETY_LIMIT.levels} levels (functions, brackets and choices inside each other) and ${VALUE_SAFETY_LIMIT.pieces} pieces: this has more`,
			})
		return given
	}, of)

// ─── Settings ────────────────────────────────────────────────────────────

// The value's description is here, not on its shared definition (see "A value", above). Each kind
// of setting runs its value's walk on the setting, as a check on the shared definition would be
// written out again in the published schema.
const setting = <V extends z.ZodType>(of: V) =>
	z.strictObject({
		value: withinSafetyLimit(of).meta({
			description:
				"CSS's own value: one piece, or a run of pieces in order, with commas, slashes and maths signs as pieces. Keywords are in lower case (`transparent`, `currentcolor` and the system colours are keywords); a yes-or-no value is 1 or 0",
		}),
		note: note.optional(),
	})
// A rule may clear a part or a spec part: `null` unsets it there.
const clearableValue = value.nullable()

// Each setting's value as the file holds it, by its shape, for what reads a stored one back
// (storedValue.ts): a token's; a rule's part or spec part, which may be cleared; and the rest (a
// property, and a part's default, formula or theme-wide value).
export { clearableValue as themeClearableValue, tokenValue as themeTokenValue, value as themeValue }

const partName = z
	.string()
	.max(LONGEST.partName)
	.regex(NAME)
	.meta({ description: 'Lower case words joined by hyphens: `fill-alpha`' })

// ─── The file's schema, from the names it takes ──────────────────────────
// Every check of a name asks the names it's given, so one schema reads a file by this release's
// names, or by others (T-227).

/** The theme file's schema, taking these names of each kind. */
export const themeFileSchemaFor = (names: Readonly<Record<NameKind, readonly string[]>>) => {
	const says = releaseAnswers(names, DEPRECATED_NAMES)

	// A name on its own: its shape, then the release's check.
	const releaseName = (kind: TextNameKind) =>
		listsNames(
			kind,
			z
				.string()
				.regex(NAME_SHAPES[kind], { abort: true })
				.refine((name) => says(kind, name) !== 'hasNot', {
					error: (issue) => releaseHasNo(kind, String(issue.input)),
				}),
		)

	// A map keyed by names of one kind: each key's shape, then the release's check, on the map, so a
	// key the release hasn't is found at its path without hiding the file's other checks.
	const releaseKeyed = <Entry extends z.ZodType>(kind: TextNameKind, entry: Entry) =>
		z.record(nameShape(kind), entry).superRefine((map, context) => {
			for (const key of Object.keys(map))
				if (says(kind, key) === 'hasNot')
					context.addIssue({
						code: 'custom',
						path: [key],
						message: releaseHasNo(kind, key),
					})
		})

	// What the file's checks refuse of what a value's walk finds: all but a deprecated name, which
	// still works (the build warns of it).
	function* refusedFindings(
		findings: Iterable<ValueFinding>,
	): Generator<{ message: string; path: Path }> {
		for (const finding of findings) {
			const issue = findingIssue(finding, says)
			if (issue && issue.is !== 'deprecated')
				yield { path: finding.path, message: issue.message }
		}
	}

	// Adds what the walk refuses as the file's issues, at the value's place.
	const refuseIn = (
		context: z.core.$RefinementCtx,
		at: Path,
		findings: Iterable<ValueFinding>,
	) => {
		for (const { message, path } of refusedFindings(findings))
			context.addIssue({ code: 'custom', message, path: [...at, ...path] })
	}

	const valueSetting = setting(value).superRefine((given, context) =>
		refuseIn(context, ['value'], valueFindings(given.value)),
	)
	const partSetting = setting(clearableValue).superRefine((given, context) => {
		if (given.value !== null) refuseIn(context, ['value'], valueFindings(given.value))
	})
	const tokenSetting = setting(tokenValue).superRefine((given, context) =>
		refuseIn(context, ['value'], tokenValueFindings(given.value)),
	)

	const className = releaseName('class')
	const classList = eachOnce(z.array(className).min(1), 'Each class is named once')
	const partMap = notEmpty(z.record(partName, partSetting))

	// ─── A part ──────────────────────────────────────────────────────────────

	const part = withKeysRules(
		z
			.strictObject({
				label: shownName(z.string().max(LONGEST.partLabel)).meta({
					description: 'Its name as the editor shows it: one line',
				}),
				type: z
					.string()
					.max(LONGEST.partType)
					// Not said in the published schema.
					.superRefine((type, context) => {
						for (const { is, message } of partTypeIssues(type, says))
							if (is !== 'deprecated') context.addIssue({ code: 'custom', message })
					})
					.meta({
						description:
							"What values it takes, in CSS's own notation: `<color>`, `<length>`, `<shadow>#`; a yes-or-no part is `<integer [0,1]>`",
						examples: [
							'<color>',
							'<length>',
							'<number>',
							'<percentage>',
							'<line-style>',
							'<shadow>#',
							'<integer [0,1]>',
						],
					}),
				passesDown: z
					.literal(true)
					.optional()
					.meta({ description: 'Whether boxes inside take it on' }),
				default: withinSafetyLimit(value)
					.optional()
					.meta({ description: 'Its value where no rule sets it' }),
				formula: withinSafetyLimit(value).optional().meta({
					description: 'What it is worked out from, for a part no rule sets',
				}),
				note: note.optional(),
			})
			.superRefine((given, context) => {
				if (given.default !== undefined)
					refuseIn(context, ['default'], valueFindings(given.default))
				if (given.formula !== undefined)
					refuseIn(context, ['formula'], valueFindings(given.formula))
			}),
		[atMostOne(['default', 'formula'], 'A part has a default or a formula, not both')],
	)

	// ─── A rule ──────────────────────────────────────────────────────────────

	const rule = withKeysRules(
		z.strictObject({
			classes: classList.meta({ description: 'The classes the styled element wears' }),
			element: releaseName('element').optional(),
			decoration: releaseName('decoration').optional(),
			keyboardFocus: z
				.literal(true)
				.optional()
				.meta({ description: 'Only while it has focus from the keyboard' }),
			inAnyState: z
				.literal(true)
				.optional()
				.meta({
					description: `Its classes for a browser state (${ALWAYS_WORN_STATES.join(', ')}) apply whether or not the state does`,
				}),
			inside: classList
				.optional()
				.meta({ description: 'Only inside an element wearing these' }),
			hasChild: classList.optional().meta({
				description: 'Only when a child wears these',
			}),
			has: classList.optional().meta({
				description: 'Only when something within wears these',
			}),
			parts: partMap.optional(),
			parentParts: partMap.optional(),
			specParts: notEmpty(releaseKeyed('specPart', partSetting)).optional(),
			properties: notEmpty(releaseKeyed('property', valueSetting)).optional(),
			makes: eachOnce(z.array(releaseName('property')).min(1), 'Each property is named once')
				.optional()
				.meta({
					description:
						'The properties made from parts that are written on it: a property is made from parts or set plainly, never both',
				}),
			note: note.optional(),
		}),
		[
			atMostOne(
				['inside', 'hasChild', 'has'],
				'A rule has at most one of inside, hasChild and has',
			),
			atLeastOne(
				['parts', 'parentParts', 'specParts', 'properties', 'makes'],
				'A rule sets or makes at least one thing',
			),
		],
	)
		// Not said in the published schema, which names no classes: they're a release's.
		.superRefine((written, context) => {
			if (
				written.inAnyState
				&& !written.classes.some((name) => ALWAYS_WORN_STATES.includes(name))
			)
				context.addIssue({
					code: 'custom',
					message: `A rule in any state names one of ${ALWAYS_WORN_STATES.join(', ')} in its classes; leave inAnyState out otherwise`,
					path: ['classes'],
				})
		})

	// ─── The theme ───────────────────────────────────────────────────────────

	return withKeysRules(
		z.strictObject({
			$schema: z.string().optional().meta({
				description: "The published schema's address, for code editors; never stored",
			}),
			engines: z.strictObject({
				sitefreq: z
					.string()
					.max(LONGEST.version)
					.regex(SITEFREQ_RANGE)
					.meta({
						description:
							"The Sitefreq versions it works on, in npm's form: `>=` the version it was made on. Written when it is published",
						examples: ['>=0.1.0'],
					}),
			}),
			id: themeId.meta({ description: "The theme's ID, the same in every release of it" }),
			name: shownName(z.string().max(LONGEST.themeName)).meta({
				description: 'Its name as people see it: one line',
			}),
			class: z.string().max(LONGEST.class).regex(NAME).optional().meta({
				description: 'Its class; needed when it has parts, as their names are made from it',
			}),
			version: releaseVersion.max(LONGEST.version).meta({
				description:
					'This release of it: MAJOR.MINOR.PATCH, from 1.0.0. Worked out when it is released, never chosen',
				examples: ['1.0.0'],
			}),
			author: z
				.string()
				.max(LONGEST.author)
				.regex(AUTHOR)
				.optional()
				.meta({
					description:
						"The store account that releases it: lower-case letters and digits, with hyphens between. Left out for a site's own theme",
					examples: ['sitefreq'],
				}),
			parent: z
				.strictObject({
					id: themeId.meta({ description: "The parent theme's ID" }),
					versions: z
						.string()
						.max(LONGEST.version)
						.regex(PARENT_VERSIONS)
						.meta({
							description:
								"The parent's releases it works with, in npm's form: `^` a release of the parent. Written when it is published",
							examples: ['^1.0.0'],
						}),
				})
				.optional()
				.meta({ description: 'The theme it is built on; left out for a main theme' }),
			note: note.optional(),
			codeColors: releaseName('codeScheme')
				.optional()
				.meta({
					description:
						"The colours of code, by the name of one of highlight.js's base16 schemes. Left out, its parent's, or for a main theme ros-pine-dawn",
					examples: ['ros-pine-dawn'],
				}),
			// Required in a child too: left out, it wouldn't be its parent's but that of the theme
			// around it, as it's written wherever the theme's tokens are (T-343).
			colorScheme: z.enum(COLOR_SCHEMES).meta({
				description:
					"Whether it's light or dark, so the browser draws its own parts, such as scrollbars, to match",
				examples: ['light'],
			}),
			tokens: notEmpty(releaseKeyed('token', tokenSetting))
				.optional()
				.meta({ description: "Values for the spec's tokens, by their whole name" }),
			parts: notEmpty(z.record(partName, part))
				.optional()
				.meta({ description: 'Its own parts, by name' }),
			parentParts: notEmpty(z.record(partName, valueSetting))
				.optional()
				.meta({ description: "Values it gives its parent's parts for the whole theme" }),
			madeProperties: notEmpty(releaseKeyed('property', valueSetting))
				.optional()
				.meta({ description: 'The properties it makes from parts, each with its formula' }),
			rules: z.array(rule).min(1).optional(),
		}),
		[
			needs('parts', 'class', 'A theme with parts needs a class'),
			needs('parentParts', 'parent', "Values for a parent's parts need a parent"),
		],
	).meta({
		title: 'Sitefreq theme file',
		description:
			"A theme for Sitefreq's design system. Installing it also checks what this can't: references that resolve, each value against its property's grammar, a part's type, a colour function given only numbers, types that match, the same rule shape twice, and the app's own limits.",
	})
}

/** A theme file of this release: its names, and today's format. */
export const themeFile = themeFileSchemaFor(RELEASE_NAMES)

export type ThemeFile = z.infer<typeof themeFile>

// A kind's names as the published schema lists them: this release's, the deprecated ones apart and
// marked with JSON Schema's `deprecated`, which a code editor shows struck through.
function listNames(
	jsonSchema: z.core.JSONSchema.JSONSchema,
	kind: TextNameKind,
	deprecatedNames: readonly string[],
) {
	const rest = Object.fromEntries(
		Object.entries(jsonSchema).filter(([key]) => key !== 'type' && key !== 'pattern'),
	)
	for (const key of Object.keys(jsonSchema)) Reflect.deleteProperty(jsonSchema, key)
	const deprecated = new Set(deprecatedNames)
	const current = RELEASE_NAMES[kind].filter((name) => !deprecated.has(name))
	Object.assign(
		jsonSchema,
		deprecated.size === 0
			? { type: 'string', enum: current }
			: {
					anyOf: [
						{ type: 'string', enum: current },
						{ type: 'string', enum: [...deprecated], deprecated: true },
					],
				},
		rest,
	)
}

// The published JSON Schema made from it: what a code editor checks a theme file against and
// explains on hover. The deprecated names are this release's unless given.
export const themeFileJsonSchema = (
	deprecated: Readonly<Record<NameKind, readonly string[]>> = DEPRECATED_NAMES,
): z.core.JSONSchema.JSONSchema =>
	z.toJSONSchema(themeFile, {
		io: 'input',
		override: ({ zodSchema, jsonSchema }) => {
			if (zodSchema === readsToken) Object.assign(jsonSchema, rolesJsonSchema())
			const kind = namesOfKind.get(zodSchema)
			if (kind !== undefined) listNames(jsonSchema, kind, deprecated[kind])
		},
	})

// JSON Schema's words that only explain.
const PROSE = new Set(['description', 'examples'])

// The theme file's format alone, whose hash the release record keeps: the published schema without
// the lists the record holds in its own right (each kind's names, the composite tokens' roles, the
// named colours), so a change to a list counts once, as the list's, and without what only explains.
export const themeFileFormat = (): unknown =>
	JSON.parse(
		JSON.stringify(
			z.toJSONSchema(themeFile, {
				io: 'input',
				override: ({ zodSchema, jsonSchema }) => {
					if (zodSchema === keyword) Reflect.deleteProperty(jsonSchema, 'not')
				},
			}),
			(key, value: unknown) => (PROSE.has(key) ? undefined : value),
		),
	)
