// A theme's tokens as CSS (T-190), and how any value reads one. Colour tokens stay bare "r g b"
// until whole colours (T-190's agreed limit): a colour token holds `R G B` or another colour token,
// and a read of one where a colour goes is `rgb(var(--sf-…))`. A shadow token is written whole,
// colour included, and each of its roles as the token's name then the role
// (`--sf-shadow-md-color`), which a read naming a role reads (T-185, owner item 4).
import { findToken } from '@sitefreq/design-system/tokens'
import { ValidationError } from '../errors.js'
import type { ThemeFile, ThemeTokenValue, ThemeValue } from '../themeFile.js'
import {
	type ReadWriters,
	type TokenRead,
	cssOfSrgbChannels,
	cssOfThemeValue,
	cssOfTokenValue,
} from './themeValueCss.js'

type Shadow = Exclude<ThemeTokenValue, ThemeValue | readonly unknown[]>
const SHADOW_ROLES = ['offsetX', 'offsetY', 'blur', 'spread', 'color'] as const

const isShadow = (value: ThemeTokenValue): value is Shadow =>
	typeof value === 'object' && !Array.isArray(value) && 'offsetX' in value

export const isColourToken = (name: string) => findToken(name)?.kind === 'color-triplet'

// A token's role as its own custom property.
export const tokenRoleName = (token: string, role: string) => `${token}-${role}`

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

// What a token's value may read: only tokens. A part's value differs between boxes; a token's is
// the theme's.
const readsOnlyTokens = (token: string): ReadWriters => {
	const refused = () => {
		throw new ValidationError(`${token} reads something other than a token`)
	}
	return {
		token: cssOfTokenRead,
		part: refused,
		parentPart: refused,
		specPart: refused,
		firstSet: refused,
	}
}

// A colour token's value, bare: an sRGB colour at full alpha, or another colour token.
function cssOfColourToken(name: string, value: ThemeTokenValue): string {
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
	throw new ValidationError(
		`${name} is a colour token: it holds an sRGB colour at full alpha or another colour token, until whole colours come`,
	)
}

const byCodeUnit = ([a]: [string, string], [b]: [string, string]) => (a < b ? -1 : a > b ? 1 : 0)

// The custom properties a theme's tokens write, sorted by name: each token, and each role of a
// shadow token.
export function tokenDeclarations(file: ThemeFile): [string, string][] {
	const declarations: [string, string][] = []
	for (const [name, setting] of Object.entries(file.tokens ?? {})) {
		if (setting === undefined) continue
		const { value } = setting
		const writers = readsOnlyTokens(name)
		if (isColourToken(name)) {
			declarations.push([name, cssOfColourToken(name, value)])
			continue
		}
		declarations.push([name, cssOfTokenValue(value, writers)])
		if (isShadow(value)) {
			for (const role of SHADOW_ROLES)
				declarations.push([
					tokenRoleName(name, role),
					cssOfThemeValue(value[role], writers),
				])
			if (value.inset) declarations.push([tokenRoleName(name, 'inset'), 'inset'])
		}
	}
	return declarations.toSorted(byCodeUnit)
}
