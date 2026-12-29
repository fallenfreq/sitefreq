import { parse, printParseErrorCode, type ParseError } from 'jsonc-parser'

/** JSON as it's typed: its value, or what's wrong with it, by line. */
export type ReadJson = { value: unknown } | { problem: string }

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

/** Reads JSON. `JSON.parse` words and places its errors differently in each browser. */
export function readJson(text: string): ReadJson {
	if (text.trim() === '') return { problem: "There's nothing here." }
	const errors: ParseError[] = []
	const value: unknown = parse(text, errors, {
		disallowComments: true,
		allowTrailingComma: false,
	})
	const [first] = errors
	if (!first) return { value }
	const why = words[printParseErrorCode(first.error)] ?? "this can't be read"
	const line = text.slice(0, first.offset).split('\n').length
	return { problem: `Line ${line}: ${why}.` }
}
