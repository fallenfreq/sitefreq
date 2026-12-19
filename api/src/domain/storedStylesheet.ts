import { MAX_PIECE_BYTES } from '../schemas/siteDesign.js'
import { ValidationError } from './errors.js'

// The stylesheet as it's stored: its pieces, and its hash. Plain code, used by every path that
// stores one (the seed command; an admin's save), so each writes the same pieces.

// The most a stored stylesheet may be, about four times the root theme's with the seed's others
// (222 KB): a larger one is refused with a message.
export const MAX_STYLESHEET_BYTES = 1_000_000

// The stylesheet cut into pieces of at most MAX_PIECE_BYTES, in order. A cut never splits a
// character, so each piece is whole text and joining them gives the stylesheet back.
export function cutIntoPieces(css: string): string[] {
	const bytes = new TextEncoder().encode(css)
	if (bytes.length > MAX_STYLESHEET_BYTES)
		throw new ValidationError(
			`The stylesheet is ${Math.ceil(bytes.length / 1000)} KB: at most ${MAX_STYLESHEET_BYTES / 1000} KB is stored`,
		)
	// A byte-order mark starting a piece is kept, as it's the stylesheet's text.
	const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
	const pieces: string[] = []
	let start = 0
	while (start < bytes.length) {
		let end = Math.min(start + MAX_PIECE_BYTES, bytes.length)
		// A UTF-8 continuation byte (10xxxxxx) is mid-character: cut before its character starts.
		while (end < bytes.length && ((bytes[end] ?? 0) & 0xc0) === 0x80) end--
		pieces.push(decoder.decode(bytes.subarray(start, end)))
		start = end
	}
	return pieces
}

// The stylesheet's SHA-1, in hex: its ETag, so any change to it gives a new one.
export async function stylesheetHash(css: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(css))
	return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}
