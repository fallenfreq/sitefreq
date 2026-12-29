import type { CodeProblem } from '#/editor/extensions/codeProblems'

// Each declaration of a `style`: up to the next `;` that isn't in quotes, brackets or a comment.
const DECLARATION =
	/(?:\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|\((?:[^()]|\([^()]*\))*\)|[^;])+/g
const COMMENT = /\/\*[\s\S]*?(?:\*\/|$)/g

/** What a block's `style` holds that the browser drops, by the browser's own reading of each part. */
export function styleProblems(style: string): CodeProblem[] {
	const problems: CodeProblem[] = []
	for (const { 0: written, index } of style.matchAll(DECLARATION)) {
		// Comments as spaces, so places stay as they are.
		const part = written.replace(COMMENT, (comment) => ' '.repeat(comment.length))
		const said = part.trim()
		if (!said) continue
		const from = index + part.indexOf(said)
		const colon = said.indexOf(':')
		const name = said.slice(0, colon).trim()
		const at = (start: number, end: number, message: string) =>
			problems.push({ from: from + start, to: from + end, message })
		if (colon < 1) {
			at(0, said.length, 'This needs a property and a value, such as color: red.')
			continue
		}
		const value = said
			.slice(colon + 1)
			.replace(/!\s*important\s*$/i, '')
			.trim()
		if (CSS.supports(name, value)) continue
		if (!name.startsWith('--') && !CSS.supports(name, 'inherit'))
			at(0, name.length, `There's no CSS property called ${name}.`)
		else if (!value) at(0, said.length, `${name} has no value.`)
		else
			at(
				said.indexOf(value, colon + 1),
				said.length,
				`${name} doesn't take this value, or a ; is missing in it.`,
			)
	}
	return problems
}
