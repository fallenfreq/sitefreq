// Code's colours, where highlight.js meets the themes: it splits code into kinds of word, each with a
// class of its own (`hljs-string`), and these rules colour them from the scheme the theme there names
// (`codeColors` in its file). One set of rules, and each theme gives only its scheme's colours, so
// they follow the theme wherever one starts. Sitefreq's own, not the spec's.
import { CODE_COLOUR_NAMES, CODE_RULES, CODE_SCHEMES } from './codeSchemes.js'

export type CodeScheme = keyof typeof CODE_SCHEMES
const isCodeScheme = (name: string): name is CodeScheme => Object.hasOwn(CODE_SCHEMES, name)

/** The schemes a theme may name. */
export const CODE_SCHEME_NAMES = Object.keys(CODE_SCHEMES).filter(isCodeScheme)

/** A scheme's colours, for where its theme starts; none for one this release hasn't. */
export function codeColoursOf(name: string): [string, string][] | undefined {
	if (!isCodeScheme(name)) return undefined
	const colours = CODE_SCHEMES[name].split(' ')
	return CODE_COLOUR_NAMES.map((base, at) => [`--code-base${base}`, `#${colours[at] ?? ''}`])
}

/** The colours a main theme has with no scheme of its own. */
export const USUAL_CODE_COLOURS = codeColoursOf('ros-pine-dawn') ?? []

// Over an element's own look (`sf-element`), as a code field's frame has code's background and not a
// frame's, and under a variant, a context, a state or a colour put on the block.
export const CODE_COLOURS = `@layer sf-bundle {
${CODE_RULES.replace(/^/gm, '\t')}
}
`
