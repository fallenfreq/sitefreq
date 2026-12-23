// A theme file's release made without a database (T-224): its rows (themeRows.ts), its pieces
// (themePieces.ts) and its file hash (themeFileHash.ts), made once here for loading it and for
// the release record.
//
// Plain code, so an admin's browser runs it too.
import type { ThemeFile } from './themeFile.js'
import { themeFileHash } from './themeFileHash.js'
import { type ThemePieces, themePieces } from './themePieces.js'
import { type ThemeRows, themeRowsOf } from './themeRows.js'

/** A theme file's release made without a database: its rows, its pieces and its file hash, as
 * loading it stores them and the release record keeps them. */
export async function themeReleaseOf(
	file: ThemeFile,
): Promise<{ rows: ThemeRows; pieces: ThemePieces; fileHash: string }> {
	const rows = themeRowsOf(file)
	const [release] = rows.releaseRows
	const [pieces] = release ? themePieces(rows, [release.id]) : []
	if (!pieces) throw new Error('A file makes one release')
	return { rows, pieces, fileHash: await themeFileHash(pieces) }
}
