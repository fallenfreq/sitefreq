// What a value in a theme file may hold (T-179, "Theme files", its format): CSS's own grammar, as
// css-tree checks each value against its property's at install, reached from the properties the
// spec lets a theme set. The format narrows it to one written form: standard CSS, no image from an
// address (another site would see every visitor, until themes carry their own files) and no
// `var()`, as a file reads tokens and parts through its own reads.
import { type DSNode, definitionSyntax, lexer } from '@eslint/css-tree'
import { THEME_PROPERTIES } from '@sitefreq/design-system/themeProperties'
import { CONTAINER_UNITS } from '@sitefreq/design-system/validator/rules/noContainerUnits'
import cssFunctions from 'mdn-data/css/functions.json' with { type: 'json' }

// The types, keywords and functions the properties' grammar reaches. A browser-prefixed or
// non-standard type is skipped.
const reached = {
	types: new Set<string>(),
	keywords: new Set<string>(),
	functions: new Set<string>(),
}
const visit = (syntax: DSNode | null | undefined): void => {
	if (!syntax) return
	definitionSyntax.walk(syntax, (node) => {
		if (node.type === 'Keyword') reached.keywords.add(node.name.toLowerCase())
		else if (node.type === 'Function') reached.functions.add(node.name)
		else if (
			node.type === 'Type'
			&& !node.name.startsWith('-')
			&& !reached.types.has(node.name)
		) {
			reached.types.add(node.name)
			visit(lexer.types[node.name]?.syntax)
		} else if (node.type === 'Property') visit(lexer.properties[node.name]?.syntax)
	})
}
for (const { name } of THEME_PROPERTIES) visit(lexer.properties[name]?.syntax)

const mdnFunctions: Record<string, { status: string }> = cssFunctions
function functionOutByRule(name: string): boolean {
	const status = mdnFunctions[`${name}()`]?.status
	return (
		name.startsWith('-')
		|| name === 'url'
		|| name === 'var'
		|| status === 'nonstandard'
		|| status === 'obsolete'
	)
}

// The functions a value may call, by name without brackets: those the properties' grammar names,
// and CSS's maths (`calc()`, `min()`, `clamp()`, `round()`…), which the grammar takes anywhere a
// number fits rather than naming, from MDN's list of CSS functions.
export const THEME_FUNCTIONS: readonly string[] = [
	...new Set([
		...reached.functions,
		...Object.keys(mdnFunctions).map((name) => name.slice(0, -'()'.length)),
	]),
]
	.filter((name) => !functionOutByRule(name))
	.sort()

// The units a number may carry: every CSS unit but those the spec rules out, and `%`.
export const THEME_UNITS: readonly string[] = [
	...Object.values(lexer.units)
		.flat()
		.filter((unit) => !CONTAINER_UNITS.has(unit)),
	'%',
].sort()

// Whether text is a type in CSS's value definition syntax, the notation the specs write each
// property's grammar in and `@property`'s `syntax` is part of (`<color>`, `<shadow>#`,
// `<integer [0,1]>`, `<'border-top-style'>`), naming only types and properties CSS has: a part's
// type. Values are matched against it at install.
export function isCssType(text: string): boolean {
	let syntax: DSNode
	try {
		syntax = definitionSyntax.parse(text)
	} catch {
		return false
	}
	let known = true
	definitionSyntax.walk(syntax, (node) => {
		if (node.type === 'Type' && (node.name.startsWith('-') || !lexer.types[node.name]))
			known = false
		else if (node.type === 'Property' && !lexer.properties[node.name]) known = false
	})
	return known
}

// The keywords and functions one of the grammar's types takes, through the types it names.
function namedBy(type: string): { keywords: string[]; functions: string[] } {
	const keywords = new Set<string>()
	const functions = new Set<string>()
	const walk = (syntax: DSNode | null | undefined): void => {
		if (!syntax) return
		definitionSyntax.walk(syntax, (node) => {
			if (node.type === 'Keyword') keywords.add(node.name)
			else if (node.type === 'Type' && node.name.endsWith('()'))
				functions.add(node.name.slice(0, -'()'.length))
			else if (node.type === 'Type') walk(lexer.types[node.name]?.syntax)
		})
	}
	walk(lexer.types[type]?.syntax)
	return { keywords: [...keywords].sort(), functions: [...functions].sort() }
}

// The colour spaces a colour may be written in: CSS's.
export const COLOUR_SPACES: readonly string[] = namedBy('color-space').keywords

// A colour's name (`red`) and the functions that write a colour from its numbers (`rgb()`): a
// file writes a colour made only of numbers as a colour object instead.
export const NAMED_COLOURS: readonly string[] = namedBy('named-color').keywords
export const COLOUR_FUNCTIONS: readonly string[] = namedBy('color-function').functions

// The keywords the properties' grammar names, in lower case as CSS writes them out. Some
// properties also take names of their own (property names in `transition-property`, counter
// styles in `list-style-type`), so these are suggestions; whether a word fits is the property's
// grammar's call. A colour's name is left out, as the format refuses it.
export const THEME_KEYWORDS: readonly string[] = [...reached.keywords]
	.filter((keyword) => !keyword.startsWith('-') && !NAMED_COLOURS.includes(keyword))
	.sort()
