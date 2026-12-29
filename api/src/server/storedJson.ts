// A value as superjson text, with stored JSON text put in as it is (T-306). On Cloudflare, encoding
// a page's stored content again inside another JSON text costs about 5 ms a megabyte (every `"`
// escaped), half the free plan's 10 ms a request; copying it in costs nearly nothing. So the value is
// written with a placeholder where the stored JSON goes, and the stored text replaces the
// placeholder's string. superjson notes only values it transforms (dates and the like), so in the
// browser the stored JSON comes back as the plain value it is.
import superjson from 'superjson'

/** The value `make` makes, as superjson text, with the stored JSON text where it put the placeholder
 * it was given. The stored text must be valid JSON: it isn't parsed, so it isn't checked. It may
 * instead be a marker that the stored JSON is streamed in place of (textWithStreams.ts). */
export function superjsonWithStoredJson(
	make: (placeholder: string) => unknown,
	storedJson: string,
): string {
	const placeholder = crypto.randomUUID()
	const text = superjson.stringify(make(placeholder))
	const quoted = `"${placeholder}"`
	const at = text.indexOf(quoted)
	if (at === -1 || text.includes(quoted, at + 1))
		throw new Error('The stored JSON must go in exactly one place')
	// By slicing: a replacement's `$&` would expand.
	return text.slice(0, at) + storedJson + text.slice(at + quoted.length)
}
