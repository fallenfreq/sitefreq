const NAMED_AT_MOST = 5

/** Pages' names in a message: the first few, and how many more. */
export function pagesInWords(names: readonly string[]): string {
	const more = names.length - NAMED_AT_MOST
	const named = names.slice(0, NAMED_AT_MOST).map((name) => `“${name}”`)
	return `${named.join(', ')}${more > 0 ? ` and ${more} more` : ''}`
}
