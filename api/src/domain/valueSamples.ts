// A sample of a CSS type: a value it takes, written in place of a read when a value is matched
// against a property's grammar, as css-tree can't match a value holding `var()` (T-216's Values). No
// library writes values from a syntax, so this is ours: a type CSS defines in words takes its sample
// from a table, any other is written from its syntax (the value definition syntax, read by css-tree).
// Each sample stands for any value of its type, an accepted limit: one sample for each top-level
// alternative (`<color> | none` gives two), and a list type two items, so a place that takes one
// item finds it.
import { type DSNode, type DSNodeMultiplier, lexer } from '@eslint/css-tree'
import { CSS_TYPE_NAMES, namesInCssType, parsedCssType } from './themeValues.js'

interface Dimension {
	number: number
	unit: string
}
type InWords = Dimension | string | null

// The types css-tree defines in words, having no syntax to write one from, that the notation can
// name (`<[-token>` it can't), each with a sample:
// a number with its unit where the type may take a range, so the sample can be kept in it; `1` for
// a number fits `[0,1]`, font weights and `[0,∞]`. `<color>` has a grammar, but one simple colour
// stands for it. `<whitespace-token>` can't stand alone in a value, so it has none.
export const SAMPLES_IN_WORDS: Readonly<Record<string, InWords>> = {
	color: 'red',
	length: { number: 0, unit: 'px' },
	percentage: { number: 0, unit: '%' },
	number: { number: 1, unit: '' },
	integer: { number: 1, unit: '' },
	zero: '0',
	dimension: { number: 0, unit: 'px' },
	angle: { number: 0, unit: 'deg' },
	time: { number: 0, unit: 's' },
	frequency: { number: 0, unit: 'hz' },
	resolution: { number: 1, unit: 'dppx' },
	flex: { number: 1, unit: 'fr' },
	decibel: { number: 0, unit: 'db' },
	semitones: { number: 0, unit: 'st' },
	string: '"a"',
	ident: 'a',
	'custom-ident': 'a',
	'dashed-ident': '--a',
	'custom-property-name': '--a',
	'hex-color': '#000',
	'an-plus-b': '2n+1',
	urange: 'U+0-7F',
	'declaration-value': 'a',
	'any-value': 'a',
	'id-selector': '#a',
	'attr-unit': 'px',
	'ident-token': 'a',
	'function-token': 'a(',
	'at-keyword-token': '@a',
	'hash-token': '#a',
	'string-token': '"a"',
	'bad-string-token': '"a\n',
	'url-token': 'url(a)',
	'bad-url-token': 'url(a b)',
	'delim-token': '!',
	'number-token': '1',
	'percentage-token': '0%',
	'dimension-token': '0px',
	'whitespace-token': null,
	'CDO-token': '<!--',
	'CDC-token': '-->',
	'colon-token': ':',
	'semicolon-token': ';',
	'comma-token': ',',
}
const IN_WORDS: ReadonlyMap<string, InWords> = new Map(Object.entries(SAMPLES_IN_WORDS))

// What css-tree matches no value holding: a sample never calls them.
const NEVER_MATCHED = new Set(['var(', 'env('])

// A comma the grammar writes, apart from text that's a comma, as CSS leaves some out (below).
const COMMA: unique symbol = Symbol('a comma the grammar writes')
type Written = (string | typeof COMMA)[]

// A type's or property's syntax, by its name in the value definition syntax.
const syntaxOfType = (name: string) => lexer.types[name]?.syntax ?? undefined
// A property named as a type is one item of it, as CSS Values 4 defines it ("Property value
// ranges"): a property whose grammar is one comma-separated list loses the list.
function syntaxOfProperty(name: string): DSNode | undefined {
	const syntax = lexer.properties[name]?.syntax ?? undefined
	if (syntax?.type !== 'Group' || syntax.explicit || syntax.terms.length !== 1) return syntax
	const [only] = syntax.terms
	return only?.type === 'Multiplier' && only.comma ? only.term : syntax
}

const isEmpty = (written: Written) => written.every((piece) => piece === COMMA)

// One value of a syntax, or undefined when none can be written. `within` holds the types and
// properties being written, so one that names itself is written by another of its alternatives.
function write(node: DSNode, within: Set<string>): Written | undefined {
	switch (node.type) {
		case 'Keyword':
			return [node.name]
		case 'Function':
			return NEVER_MATCHED.has(`${node.name.toLowerCase()}(`) ? undefined : [`${node.name}(`]
		case 'Token':
			return [node.value]
		case 'String':
			// Quoted in the syntax: `'+'`.
			return [node.value.slice(1, -1)]
		case 'Comma':
			return [COMMA]
		case 'AtKeyword':
			return [`@${node.name}`]
		case 'Type': {
			const inWords = IN_WORDS.get(node.name)
			if (inWords === null) return undefined
			if (typeof inWords === 'string') return [inWords]
			if (inWords) return [dimensionIn(inWords, node.opts)]
			return writeNamed(`<${node.name}>`, syntaxOfType(node.name), within)
		}
		case 'Property':
			return writeNamed(`<'${node.name}'>`, syntaxOfProperty(node.name), within)
		case 'Multiplier':
			return writeRepeated(node, within)
		case 'Group':
			return writeGroup(node, within)
	}
}

// A number with its unit, kept in the type's range: its nearest end when outside.
function dimensionIn(
	{ number, unit }: Dimension,
	range: { min: number | null; max: number | null } | null,
) {
	const kept = Math.min(Math.max(number, range?.min ?? -Infinity), range?.max ?? Infinity)
	return `${kept}${unit}`
}

function writeNamed(name: string, syntax: DSNode | undefined, within: Set<string>) {
	if (!syntax || within.has(name)) return undefined
	within.add(name)
	try {
		return write(syntax, within)
	} finally {
		within.delete(name)
	}
}

// A list type (`#`, `+`, `*`) as two items, at most as many as it takes; any other its least.
function writeRepeated(node: DSNodeMultiplier, within: Set<string>): Written | undefined {
	const unbounded = node.max === 0
	const count =
		node.comma || unbounded
			? Math.min(Math.max(node.min, 2), unbounded ? Infinity : node.max)
			: node.min
	if (count === 0) return []
	const item = write(node.term, within)
	if (!item) return undefined
	return Array.from({ length: count }, (_, at): Written =>
		at > 0 && node.comma ? [COMMA, ...item] : item,
	).flat()
}

function writeAll(terms: readonly DSNode[], within: Set<string>): Written | undefined {
	const written: Written = []
	for (const term of terms) {
		const one = write(term, within)
		if (!one) return undefined
		written.push(...one)
	}
	return written
}

// One of `|` and `||`, the first that can be written and isn't empty; all of ` ` and `&&`. A group
// that can't be empty (`[ … ]!`) has its first optional term written if it would be.
function writeGroup(
	node: Extract<DSNode, { type: 'Group' }>,
	within: Set<string>,
): Written | undefined {
	if (node.combinator === '|' || node.combinator === '||') {
		let empty: Written | undefined
		for (const term of node.terms) {
			const one = write(term, within)
			if (one && !isEmpty(one)) return one
			empty ??= one
		}
		return node.disallowEmpty ? undefined : empty
	}
	const all = writeAll(node.terms, within)
	if (!all || !node.disallowEmpty || !isEmpty(all)) return all
	for (const [at, term] of node.terms.entries()) {
		if (term.type !== 'Multiplier' || term.min !== 0) continue
		const written = writeAll(node.terms.with(at, { ...term, min: 1 }), within)
		if (written && !isEmpty(written)) return written
	}
	return undefined
}

// The text of what's written. A comma the grammar writes is left out when nothing comes before it in
// its list, nothing after, or another comma is next to it, as CSS Values 4 omits it ("Component
// value combinators").
function textOf(written: Written): string {
	const kept: Written = []
	for (const piece of written) {
		const last = kept.at(-1)
		if (piece === COMMA) {
			if (last !== undefined && last !== COMMA && !last.endsWith('(')) kept.push(COMMA)
			continue
		}
		if (piece === ')' && last === COMMA) kept.pop()
		kept.push(piece)
	}
	if (kept.at(-1) === COMMA) kept.pop()
	return kept.map((piece) => (piece === COMMA ? ',' : piece)).join(' ')
}

/** Whether css-tree can match a value against a type: it's written in the notation, and every type
 * and property it names is one a part's type may name, which css-tree has. */
const TYPE_NAMES: ReadonlySet<string> = new Set(CSS_TYPE_NAMES)
export const canMatchAgainst = (type: string): boolean =>
	namesInCssType(type)?.every((name) => TYPE_NAMES.has(name)) ?? false

// A theme's value is never empty, so neither is a sample standing for one: an alternative that
// would be is written with its first optional term, as `[ … ]!` is (`<length>?` as `0px`).
const neverEmpty = (node: DSNode): DSNode =>
	node.type === 'Group'
		? { ...node, disallowEmpty: true }
		: { type: 'Group', combinator: ' ', terms: [node], disallowEmpty: true, explicit: false }

/** A sample for each of a type's top-level alternatives that can be written, in order, or
 * undefined when the type can't be matched against or none can be. */
export function samplesOfType(type: string): string[] | undefined {
	const syntax = canMatchAgainst(type) ? parsedCssType(type) : undefined
	if (!syntax) return undefined
	const alternatives =
		syntax.type === 'Group' && syntax.combinator === '|' ? syntax.terms : [syntax]
	const samples = alternatives.flatMap((alternative) => {
		const written = write(neverEmpty(alternative), new Set())
		return written ? [textOf(written)] : []
	})
	return samples.length > 0 ? samples : undefined
}
