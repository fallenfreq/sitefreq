// A value as superjson text, with stored JSON text put in as it is (T-306). On Cloudflare, encoding
// a page's stored content again inside another JSON text costs about 5 ms a megabyte (every `"`
// escaped), half the free plan's 10 ms a request; copying it in costs nearly nothing. So the value is
// written with a placeholder where the stored JSON goes, and the stored text replaces the
// placeholder's string. superjson notes only values it transforms (dates and the like), so in the
// browser the stored JSON comes back as the plain value it is.
import superjson from 'superjson'

/** The value `make` makes, as superjson text, with each stored JSON text where `make` put its
 * placeholder: it's given a function that makes one. The stored text must be valid JSON: it isn't
 * parsed, so it isn't checked. It may instead be a marker that the stored JSON is streamed in place of
 * (textWithStreams.ts). */
export function superjsonWithStoredJson(
	make: (stored: (json: string) => string) => unknown,
): string {
	const pieces: { quoted: string; json: string }[] = []
	const value = make((json) => {
		const placeholder = crypto.randomUUID()
		pieces.push({ quoted: `"${placeholder}"`, json })
		return placeholder
	})
	const text = superjson.stringify(value)
	const placed = pieces.map(({ quoted, json }) => {
		const at = text.indexOf(quoted)
		if (at === -1 || text.includes(quoted, at + 1))
			throw new Error('The stored JSON must go in exactly one place')
		return { at, end: at + quoted.length, json }
	})
	// Copied in by slicing: a replacement's `$&` would expand.
	let written = ''
	let from = 0
	for (const { at, end, json } of placed.sort((a, b) => a.at - b.at)) {
		written += text.slice(from, at) + json
		from = end
	}
	return written + text.slice(from)
}
