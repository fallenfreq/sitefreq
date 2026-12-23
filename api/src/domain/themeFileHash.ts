// Whether two files of one release hold the same contents, and whether anything changed since a
// release (T-224): the SHA-256 of the file made from its rows (themeFileOf.ts), less what isn't
// its contents, in RFC 8785's one form (keys sorted, one way to write a number, no spaces). Maps
// are keyed by name, so their order never counts; a note does. For identity, where the stored
// stylesheet's hash (SHA-1) is a cache tag.
//
// Plain code, so an admin's browser runs it too.
import canonicalize from 'canonicalize'
import { hexDigest } from './digest.js'
import { themeFileOf } from './themeFileOf.js'
import type { ThemePieces } from './themePieces.js'

/** The hash, in hex, of a release's file made from its pieces, so never of a file as written. The
 * version and author are left out: the author is the theme's, not the release's. */
export function themeFileHash(pieces: ThemePieces): Promise<string> {
	const { version: _version, author: _author, ...contents } = themeFileOf(pieces)
	const text = canonicalize(contents)
	if (text === undefined) throw new Error('A theme file is always JSON')
	return hexDigest('SHA-256', text)
}
