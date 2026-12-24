// What a value in a theme file may hold (T-179, "Theme files", its format): CSS's own grammar, as
// css-tree checks each value against its property's in every build (valueFit.ts), reached from the
// properties the spec lets a theme set. The format narrows it to one written form: standard CSS, no
// image from an address (another site would see every visitor, until themes carry their own files)
// and no `var()`, as a file reads tokens and parts through its own reads.
import { type DSNode, definitionSyntax, lexer } from '@eslint/css-tree'
import { THEME_PROPERTIES } from '@sitefreq/design-system/themeProperties'
import { CONTAINER_UNITS } from '@sitefreq/design-system/validator/rules/noContainerUnits'
import cssFunctions from 'mdn-data/css/functions.json' with { type: 'json' }
import { byCodeUnit } from './codeUnits.js'

// A type and a property as CSS's notation names them: `<color>`, `<'border-top-style'>`.
const typeName = (name: string) => `<${name}>`
const propertyTypeName = (name: string) => `<'${name}'>`

// The grammar a theme's values are checked against: each property themes can use, and each type
// and property its grammar reaches, by name, with its syntax; a type CSS defines in prose
// (`<length>`) has none. A browser-prefixed or non-standard type is skipped.
// The keywords and functions that grammar names are gathered in the same walk.
const grammar = new Map<string, DSNode | null>()
const reached = { keywords: new Set<string>(), functions: new Set<string>() }
const reach = (name: string, syntax: DSNode | null | undefined): void => {
	if (grammar.has(name)) return
	grammar.set(name, syntax ?? null)
	if (!syntax) return
	definitionSyntax.walk(syntax, (node) => {
		if (node.type === 'Type' && !node.name.startsWith('-'))
			reach(typeName(node.name), lexer.types[node.name]?.syntax)
		else if (node.type === 'Property')
			reach(propertyTypeName(node.name), lexer.properties[node.name]?.syntax)
		else if (node.type === 'Keyword') reached.keywords.add(node.name.toLowerCase())
		else if (node.type === 'Function') reached.functions.add(node.name)
	})
}
for (const { name } of THEME_PROPERTIES)
	reach(propertyTypeName(name), lexer.properties[name]?.syntax)

// That grammar's rules in CSS's notation, by name in code-unit order, as the release record holds
// them (releaseRecord.ts): an update of css-tree or mdn-data shows there as the rules it changed.
export function themeGrammar(): Record<string, string | null> {
	return Object.fromEntries(
		[...grammar]
			.map(
				([name, syntax]) =>
					[name, syntax ? definitionSyntax.generate(syntax) : null] as const,
			)
			.sort(([a], [b]) => byCodeUnit(a, b)),
	)
}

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

// What a part's type may name, as CSS's notation writes each: CSS's types but browser-prefixed or
// non-standard ones (`<color>`), and its properties (`<'border-top-style'>`).
export const CSS_TYPE_NAMES: readonly string[] = [
	...Object.keys(lexer.types)
		.filter((name) => !name.startsWith('-'))
		.map(typeName),
	...Object.keys(lexer.properties).map(propertyTypeName),
].sort()

// A part's type is written in CSS's value definition syntax, the notation the specs write each
// property's grammar in and `@property`'s `syntax` is part of (`<color>`, `<shadow>#`,
// `<integer [0,1]>`, `<'border-top-style'>`). Values are matched against it in every build. Checked
// in two steps, as every name is: that it's written in the notation, then the types and properties
// it names (CSS_TYPE_NAMES).
// A type that takes a value of more pieces than any value may have is refused here, before
// anything samples or matches it: `<length>{1000000}` is short to write, and either would run out of
// memory on it.
export const parsedCssType = (text: string): DSNode | undefined => {
	try {
		const syntax = definitionSyntax.parse(text)
		return piecesTaken(syntax) > MOST_VALUE_PIECES ? undefined : syntax
	} catch {
		return undefined
	}
}

/** The most pieces a theme's value may have (themeFile.ts, "The safety limit"). */
export const MOST_VALUE_PIECES = 300

// The most pieces a value of a syntax has, as a sample of it is written (valueSamples.ts): a repeat
// with no end as two items, one alternative of several, and a type or property it names as one.
function piecesTaken(node: DSNode): number {
	if (node.type === 'Group') {
		const terms = node.terms.map(piecesTaken)
		return node.combinator === '|'
			? Math.max(0, ...terms)
			: terms.reduce((pieces, term) => pieces + term, 0)
	}
	if (node.type === 'Multiplier') {
		const most = node.max === 0 ? Math.max(node.min, 2) : node.max
		return most * piecesTaken(node.term)
	}
	return 1
}
// The types and properties a part's type names, as CSS's notation writes each, or undefined when
// parsedCssType refuses it.
export function namesInCssType(text: string): string[] | undefined {
	const syntax = parsedCssType(text)
	if (!syntax) return undefined
	const names: string[] = []
	definitionSyntax.walk(syntax, (node) => {
		if (node.type === 'Type') names.push(typeName(node.name))
		else if (node.type === 'Property') names.push(propertyTypeName(node.name))
	})
	return names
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
