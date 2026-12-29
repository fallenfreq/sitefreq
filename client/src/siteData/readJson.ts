import type { CodeProblem } from '#/editor/extensions/codeProblems'
import {
	findNodeAtLocation,
	parse,
	parseTree,
	printParseErrorCode,
	type Node,
	type ParseError,
} from 'jsonc-parser'

/** JSON as it's typed: its value, or the first thing wrong with it, by line. */
export type ReadJson = { value: unknown } | { problem: CodeProblem }

// What a mistake is, in words, by jsonc-parser's names for them.
const words: Record<string, string> = {
	CommaExpected: 'a comma, or a closing } or ], is missing before this',
	ColonExpected: 'a colon is missing after the name',
	PropertyNameExpected:
		'a name in double quotes belongs here, or the comma before is one too many',
	ValueExpected: 'a value belongs here, or the comma before is one too many',
	CloseBraceExpected: 'a } is missing',
	CloseBracketExpected: 'a ] is missing',
	EndOfFileExpected: 'there is more after the end',
	InvalidSymbol: 'this needs double quotes round it, the straight kind',
	InvalidCommentToken: 'JSON has no comments',
	UnexpectedEndOfComment: 'JSON has no comments',
	UnexpectedEndOfString: 'a closing double quote is missing',
	InvalidEscapeCharacter: 'a \\ in quotes is written \\\\',
	InvalidCharacter: 'this character belongs in double quotes, or not here',
}

const whole = (node: Node) => ({ from: node.offset, to: node.offset + node.length })

// A name written twice in one object: the last would count, and the first go without a word.
function writtenTwice(node: Node): Node | undefined {
	const names = new Set<unknown>()
	for (const child of node.children ?? []) {
		const [name] = child.type === 'property' ? (child.children ?? []) : []
		if (name && names.has(name.value)) return name
		if (name) names.add(name.value)
		const inside = writtenTwice(child)
		if (inside) return inside
	}
	return undefined
}

/** Reads JSON. `JSON.parse` words and places its errors differently in each browser. */
export function readJson(text: string): ReadJson {
	const problemAt = (from: number, to: number, why: string): ReadJson => {
		const line = text.slice(0, from).split('\n').length
		return { problem: { from, to, message: `Line ${line}: ${why}.` } }
	}
	if (text.trim() === '')
		return { problem: { from: 0, to: text.length, message: "There's nothing here." } }
	const errors: ParseError[] = []
	const value: unknown = parse(text, errors, {
		disallowComments: true,
		allowTrailingComma: false,
	})
	const [first] = errors
	if (first)
		return problemAt(
			first.offset,
			first.offset + first.length,
			words[printParseErrorCode(first.error)] ?? "this can't be read",
		)
	const tree = parseTree(text)
	const twice = tree && writtenTwice(tree)
	if (twice) {
		const { from, to } = whole(twice)
		return problemAt(from, to, `${text.slice(from, to)} is here twice`)
	}
	return { value }
}

/** Where in JSON a value is, by the keys that lead to it, or its name; for one that isn't there, the
 * start of what should hold it. */
export function placeInJson(
	text: string,
	path: readonly PropertyKey[],
	isName: boolean,
): { from: number; to: number } {
	const tree = parseTree(text)
	const keys = path.filter((key) => typeof key !== 'symbol')
	for (let depth = keys.length; tree && depth >= 0; depth--) {
		const node = findNodeAtLocation(tree, keys.slice(0, depth))
		if (!node) continue
		if (depth < keys.length) return { from: node.offset, to: node.offset + 1 }
		return whole((isName && node.parent?.children?.[0]) || node)
	}
	return { from: 0, to: text.length }
}
