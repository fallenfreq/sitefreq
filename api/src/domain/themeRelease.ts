// A theme file's release made without a database (T-224), for the release record: its pieces
// (themePieces.ts) and its file hash (themeFileHash.ts).
//
// Plain code, so an admin's browser runs it too.
import type { ThemeFile } from './themeFile.js'
import { themeFileHash } from './themeFileHash.js'
import { type ThemePieces, themePieces } from './themePieces.js'
import { themeRowsOf } from './themeRows.js'

/** A theme file's release made without a database: its pieces and its file hash. */
export async function themeReleaseOf(
	file: ThemeFile,
): Promise<{ pieces: ThemePieces; fileHash: string }> {
	const made = themeRowsOf(file)
	if ('findings' in made)
		throw new Error(
			`${file.name} can't be released: ${made.findings.map(({ piece, cause }) => `${piece}: ${cause}`).join('; ')}`,
		)
	const { rows } = made
	const [release] = rows.releaseRows
	const [pieces] = release ? themePieces(rows, [release.id]) : []
	if (!pieces) throw new Error('A file makes one release')
	return { pieces, fileHash: await themeFileHash(pieces) }
}
