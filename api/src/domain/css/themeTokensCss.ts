// A theme's tokens as CSS (T-190), and how any value reads one. Colour tokens stay bare "r g b"
// until whole colours (T-190's agreed limit): a colour token holds `R G B` or another colour token,
// and a read of one where a colour goes is `rgb(var(--sf-…))`. A composite token (a shadow) is
// written whole, colour included, and each piece of its shape as the token's name then the piece
// (`--sf-shadow-md-color`), which a read naming that role reads (T-185, owner item 4).
import { DEPRECATED_SPEC_PARTS, SPEC_PARTS } from '@sitefreq/design-system/themeProperties'
import { findToken, TOKENS_IN_FULL } from '@sitefreq/design-system/tokens'
import { BuildRefusal } from '../buildErrors.js'
import { byCodeUnit } from '../codeUnits.js'
import { compositeShapeOf, piecesOfToken, type ThemeTokenValue } from '../themeFile.js'
import type { WrittenToken } from '../tokenLoops.js'
import {
	cssOfSrgbChannels,
	cssOfThemeValue,
	cssOfTokenValue,
	type ReadWriters,
	type TokenRead,
} from './themeValueCss.js'

export const isColourToken = (name: string) => findToken(name)?.kind === 'color-triplet'

// A token's role as its own custom property.
export const tokenRoleName = (token: string, role: string) => `${token}-${role}`

// Every custom property the spec gives a name, and whether it's deprecated: its tokens, each
// composite token's parts (deprecated with their token), its parts.
const SPEC_CUSTOM_PROPERTIES = new Map<string, boolean>([
	...TOKENS_IN_FULL.flatMap(({ name, deprecated }) =>
		[name, ...piecesOfToken(name).map((part) => tokenRoleName(name, part))].map(
			(property): [string, boolean] => [property, deprecated],
		),
	),
	...SPEC_PARTS.map((part): [string, boolean] => [part, DEPRECATED_SPEC_PARTS.includes(part)]),
])

/** A custom property's standing in the spec, for what the platform's own CSS may read: the
 * stylesheet no unknown name, and the app's own code no deprecated one either, as it moves off a
 * name in the release that deprecates it (the classes made from a token keep reading it). */
export const specStandingOf = (name: string): 'current' | 'deprecated' | 'unknown' => {
	const deprecated = SPEC_CUSTOM_PROPERTIES.get(name)
	return deprecated === undefined ? 'unknown' : deprecated ? 'deprecated' : 'current'
}

// The custom property a token read reads: a role's own, or the token's.
export const propertyOfTokenRead = ({ token, role }: TokenRead) =>
	role === undefined ? token : tokenRoleName(token, role)

// Whether a token read is a bare "r g b", written as a colour where read.
export const readsColourTriplet = ({ token, role }: TokenRead) =>
	role === undefined && isColourToken(token)

// A token read: a role by its own name, a colour token as a colour.
export function cssOfTokenRead(read: TokenRead): string {
	const property = `var(${propertyOfTokenRead(read)})`
	return readsColourTriplet(read) ? `rgb(${property})` : property
}

const refusedAsNoToken = () => {
	throw new BuildRefusal('It reads something other than a token')
}

/** The writers for a value that may read only tokens: a token's, and a child's theme-wide value
 * (T-185's limits). A part's value differs between boxes; a token's is the theme's. */
export const TOKEN_ONLY_WRITERS: ReadWriters = {
	token: cssOfTokenRead,
	part: refusedAsNoToken,
	parentPart: refusedAsNoToken,
	specPart: refusedAsNoToken,
	codeColor: refusedAsNoToken,
	firstSet: refusedAsNoToken,
}

// A colour token's value, bare: an sRGB colour at full alpha, or another colour token.
function cssOfColourToken(value: ThemeTokenValue): string {
	if (
		typeof value === 'object'
		&& 'colorSpace' in value
		&& value.colorSpace === 'srgb'
		&& value.alpha === 1
	)
		return cssOfSrgbChannels(value)
	if (
		typeof value === 'object'
		&& 'token' in value
		&& value.role === undefined
		&& isColourToken(value.token)
	)
		return `var(${value.token})`
	throw new BuildRefusal(
		'A colour token holds an sRGB colour at full alpha or another colour token, until whole colours come',
	)
}

// A composite token's pieces, each as its own custom property. Every piece is written each time,
// one the value hasn't (or all, for a value that isn't one composite) cleared, so none passes down
// from an outer theme's token. A flag (a shadow's `inset`) is written as its key.
function pieceDeclarations(
	name: string,
	value: ThemeTokenValue,
	writersOf: (property: string) => ReadWriters,
): [string, string][] {
	const shape = compositeShapeOf(name)
	if (!shape) return []
	const composite = shape.safeParse(value)
	const given = new Map(composite.success ? Object.entries(composite.data) : [])
	return shape.keyof().options.map((piece) => {
		const pieceValue = given.get(piece)
		const property = tokenRoleName(name, piece)
		return [
			property,
			pieceValue === undefined
				? 'initial'
				: pieceValue === true
					? piece
					: cssOfThemeValue(pieceValue, writersOf(property)),
		]
	})
}

/** Why a shadow token's value isn't one shadow, if it isn't: its class (`sf-shadow-md`) and rules
 * read the shadow's own values, which nothing else has. Not `none` either: in a rule that stacks
 * the token with another shadow, it takes the other with it. */
export function whyNotOneShadow(name: string, value: ThemeTokenValue): string | undefined {
	const shape = compositeShapeOf(name)
	if (!shape || shape.safeParse(value).success) return undefined
	if (Array.isArray(value) && value.every((item) => shape.safeParse(item).success))
		return "It's several shadows, and the token's class draws one, so the class draws nothing: a rule's `box-shadow` can stack them"
	if (typeof value === 'object' && 'token' in value)
		return "It reads another token, and the token's class draws from a shadow's own values, so the class draws nothing: give it that shadow's own values"
	if (value === 'none')
		return "It's `none`, which has no values for a rule to read, so a rule stacking it with another shadow loses both: for no shadow, give it lengths of 0 and the colour `transparent`"
	return "It isn't a shadow in the theme file's form (`color`, `offsetX`, `offsetY`, `blur`, `spread`), so the token's class draws nothing"
}

/** The custom properties one token writes, the token and each piece of a composite token, and the
 * token properties each one reads. A value it can't write is refused (BuildRefusal), and the token
 * is left out. */
export function writeToken(
	name: string,
	value: ThemeTokenValue,
): WrittenToken & { declarations: [string, string][] } {
	const reads = new Map<string, string[]>()
	const noteRead = (property: string, read: TokenRead) =>
		reads.set(property, [...(reads.get(property) ?? []), propertyOfTokenRead(read)])
	if (isColourToken(name)) {
		const css = cssOfColourToken(value)
		if (typeof value === 'object' && 'token' in value) noteRead(name, value)
		return { name, declarations: [[name, css]], reads }
	}
	// The writers for one property, noting each token it reads.
	const writersOf = (property: string): ReadWriters => ({
		...TOKEN_ONLY_WRITERS,
		token: (read) => {
			noteRead(property, read)
			return cssOfTokenRead(read)
		},
	})
	return {
		name,
		declarations: [
			[name, cssOfTokenValue(value, writersOf(name))],
			...pieceDeclarations(name, value, writersOf),
		],
		reads,
	}
}

// A theme's token declarations in the order its block writes them: by name, in code units.
export const byTokenName = ([a]: [string, string], [b]: [string, string]) => byCodeUnit(a, b)
