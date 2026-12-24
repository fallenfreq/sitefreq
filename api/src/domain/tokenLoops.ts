// Tokens that read each other in a loop: by CSS's rules none of them then has a value, so what reads
// them loses what it sets. Asked of the custom properties as they're written, as a composite token's
// pieces each read their own (`--sf-shadow-md-color`), of a theme's tokens on its own area: there
// the main theme's and its parents' are set too (generateCss.ts, "Tokens"), so a loop may run
// through theirs. Not known here: a theme a page's author puts inside another it isn't built on.

/** A token as it's written: its custom properties, and what each one reads. */
export interface WrittenToken {
	name: string
	declarations: readonly (readonly [property: string, css: string])[]
	reads: ReadonlyMap<string, readonly string[]>
}

/** What custom properties set around a theme's own read, and where each comes from in a warning's
 * words: "in Root", "by default". */
export type TokensAround = ReadonlyMap<string, { reads: readonly string[]; from: string }>

export const tokensAround = (
	tokens: readonly WrittenToken[],
	from: string,
): [string, { reads: readonly string[]; from: string }][] =>
	tokens.flatMap(({ declarations, reads }) =>
		declarations.map(([property]): [string, { reads: readonly string[]; from: string }] => [
			property,
			{ reads: reads.get(property) ?? [], from },
		]),
	)

/** Why each of a theme's tokens that's in a loop is left out. Judged again without those, until no
 * more go: where one is left out, the value around it shows through, and may close another loop. */
export function whyTokensLoop(
	own: readonly WrittenToken[],
	around: TokensAround,
): Map<string, string> {
	const why = new Map<string, string>()
	for (;;) {
		const kept = own.filter(({ name }) => !why.has(name))
		const area = new Map([...around, ...tokensAround(kept, '')])
		const found = kept.flatMap(({ name, declarations }): [string, string][] => {
			for (const [property] of declarations) {
				const loop = shortestLoop(property, area)
				if (loop) return [[name, saysLoop(loop, area)]]
			}
			return []
		})
		if (found.length === 0) return why
		for (const [name, cause] of found) why.set(name, cause)
	}
}

// How many of a loop's tokens its warning names, as a warning's text has a length it's cut at.
const NAMED = 3

function saysLoop(loop: readonly string[], area: TokensAround): string {
	if (loop.length === 0) return 'It reads itself, so a browser gives it no value'
	const named = loop.slice(0, NAMED).map((property) => {
		const from = area.get(property)?.from
		return `${property}, which${from ? ` ${from}` : ''} reads `
	})
	const more = loop.length - NAMED
	const back =
		more > 0 ? `on through ${more} more ${more === 1 ? 'token' : 'tokens'} to it` : 'it back'
	return `It reads ${named.join('')}${back}, so a browser gives none of them a value`
}

// The properties read on the way from one back to itself, in order: none when it reads itself.
function shortestLoop(from: string, area: TokensAround): string[] | undefined {
	const seen = new Set<string>()
	const paths: { at: string; through: string[] }[] = [{ at: from, through: [] }]
	for (const { at, through } of paths)
		for (const read of area.get(at)?.reads ?? []) {
			if (read === from) return through
			if (seen.has(read)) continue
			seen.add(read)
			paths.push({ at: read, through: [...through, read] })
		}
	return undefined
}
