// The most a stored stylesheet may be, about four times the root theme's with the seed's others
// (222 KB): a larger one is refused with a message. Apart from storing, so the browser's builder
// checks it without loading the database's schema.
export const MAX_STYLESHEET_BYTES = 1_000_000

/** Why a stylesheet can't be stored, or undefined when it can. */
export function tooLargeToStore(css: string): string | undefined {
	const bytes = new TextEncoder().encode(css).length
	return bytes > MAX_STYLESHEET_BYTES
		? `The stylesheet is ${Math.ceil(bytes / 1000)} KB: at most ${MAX_STYLESHEET_BYTES / 1000} KB is stored`
		: undefined
}
