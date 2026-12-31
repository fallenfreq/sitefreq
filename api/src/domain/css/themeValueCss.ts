// A theme file's value written as CSS text (T-190). What a read becomes, and "first that's set",
// depend on where the value is written (a colour token read where a colour goes, a part's default,
// its steps), so the caller writes those and this places them.
import type { ThemeTokenValue, ThemeValue } from '../themeFile.js'
import { COLOUR_FUNCTIONS } from '../themeValues.js'
import type { CodeColourMeaning } from './codeColours.js'

type Piece = Exclude<ThemeValue, readonly unknown[]>
export type Colour = Extract<Piece, { colorSpace: string }>
type Shadow = Exclude<ThemeTokenValue, ThemeValue | readonly unknown[]>

export type TokenRead = Extract<Piece, { token: string }>

// How the caller writes what this leaves to it, each as CSS text.
export interface ReadWriters {
	token: (read: TokenRead) => string
	part: (name: string) => string
	parentPart: (name: string) => string
	specPart: (name: string) => string
	codeColor: (meaning: CodeColourMeaning) => string
	// Its choices flat: a choice that is itself "first that's set" is its own choices in its place.
	firstSet: (choices: readonly ThemeValue[]) => string
}

// A run of pieces: a comma joined to what it follows, every other piece spaced.
function cssOfRun(pieces: readonly Piece[], writers: ReadWriters): string {
	return pieces
		.map((piece, at) => {
			const css = cssOfPiece(piece, writers)
			return at === 0 || piece === ',' ? css : ` ${css}`
		})
		.join('')
}

export function cssOfThemeValue(value: ThemeValue, writers: ReadWriters): string {
	return Array.isArray(value) ? cssOfRun(value, writers) : cssOfPiece(value, writers)
}

function cssOfPiece(piece: Piece, writers: ReadWriters): string {
	if (typeof piece === 'number') return String(piece)
	// A keyword or a separator.
	if (typeof piece === 'string') return piece
	if ('unit' in piece) return `${piece.value}${piece.unit}`
	if ('colorSpace' in piece) return cssOfColour(piece)
	if ('text' in piece) return cssString(piece.text)
	if ('token' in piece) return writers.token(piece)
	if ('part' in piece) return writers.part(piece.part)
	if ('parentPart' in piece) return writers.parentPart(piece.parentPart)
	if ('specPart' in piece) return writers.specPart(piece.specPart)
	if ('codeColor' in piece) return writers.codeColor(piece.codeColor)
	if ('function' in piece) return `${piece.function}(${cssOfRun(piece.args, writers)})`
	if ('group' in piece) return `(${cssOfRun(piece.group, writers)})`
	return writers.firstSet(
		piece.firstSet.flatMap((choice) =>
			typeof choice === 'object' && !Array.isArray(choice) && 'firstSet' in choice
				? choice.firstSet
				: [choice],
		),
	)
}

// A colour by its space's own function: sRGB as `rgb()`, its components times 255 as today's
// stylesheet writes them; a space CSS has a function of the same name for (`oklch`) by that; the
// rest by `color()`. The alpha is left out at 1.
function cssOfColour(colour: Colour): string {
	const { colorSpace, components, alpha } = colour
	const alphaCss = alpha === 1 ? '' : ` / ${alpha}`
	if (colorSpace === 'srgb') return `rgb(${cssOfSrgbChannels(colour)}${alphaCss})`
	const channels = components.join(' ')
	return COLOUR_FUNCTIONS.includes(colorSpace)
		? `${colorSpace}(${channels}${alphaCss})`
		: `color(${colorSpace} ${channels}${alphaCss})`
}

// An sRGB colour's channels as `rgb()` takes them, 0 to 255: `255 153 0`.
export function cssOfSrgbChannels({ components }: Colour): string {
	return components
		.map((component) =>
			// Times 255 can leave the arithmetic's own error (153.00000000000003).
			component === 'none' ? component : String(Number((component * 255).toPrecision(12))),
		)
		.join(' ')
}

// Text as a CSS string, as CSS's own "serialize a string" writes it, so a theme's text can't close
// the string and write CSS of its own.
function cssString(text: string): string {
	let css = ''
	for (const character of text) {
		const code = character.codePointAt(0) ?? 0
		if (code === 0) css += '�'
		else if (code <= 0x1f || code === 0x7f) css += `\\${code.toString(16)} `
		else if (character === '"' || character === '\\') css += `\\${character}`
		else css += character
	}
	return `"${css}"`
}

// A shadow token's whole value: one shadow, or several joined by commas.
export function cssOfTokenValue(value: ThemeTokenValue, writers: ReadWriters): string {
	if (isShadow(value)) return cssOfShadow(value, writers)
	if (Array.isArray(value) && value.every(isShadow))
		return value.map((shadow) => cssOfShadow(shadow, writers)).join(', ')
	return cssOfThemeValue(value, writers)
}

const isShadow = (value: ThemeTokenValue | Piece): value is Shadow =>
	typeof value === 'object' && !Array.isArray(value) && 'offsetX' in value

function cssOfShadow(shadow: Shadow, writers: ReadWriters): string {
	const roles = [shadow.offsetX, shadow.offsetY, shadow.blur, shadow.spread, shadow.color]
	return [
		...(shadow.inset ? ['inset'] : []),
		...roles.map((role) => cssOfThemeValue(role, writers)),
	].join(' ')
}
