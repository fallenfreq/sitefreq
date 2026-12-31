// The SQL the site commands (seed.ts, stylesheet.ts) write into one file for
// `wrangler d1 execute --file`, which applies it in one go: a statement that fails leaves the
// database as it was.
import type { SQLOutputValue } from 'node:sqlite'
import { cutIntoPieces, stylesheetHash } from '../domain/storedStylesheet.js'
import type { BuiltStylesheet } from '../domain/stylesheetBuilder.js'

// D1 refuses a statement over 100 KB; inserts are split well below that.
const MAX_STATEMENT_BYTES = 50_000

export type Row = Record<string, SQLOutputValue>

export const quote = (value: SQLOutputValue | undefined) => {
	if (value === null || value === undefined) return 'NULL'
	if (typeof value === 'number' || typeof value === 'bigint') return String(value)
	return `'${String(value).replaceAll("'", "''")}'`
}

/** Multi-row inserts, split by size. */
export function inserts(table: string, list: Row[], { verb = 'INSERT' } = {}): string[] {
	const [first] = list
	if (!first) return []
	const names = Object.keys(first)
	const head = `${verb} INTO ${table} (${names.join(', ')}) VALUES\n`
	const statements: string[] = []
	let tuples: string[] = []
	let bytes = 0
	for (const row of list) {
		const tuple = `(${names.map((n) => quote(row[n])).join(', ')})`
		const size = Buffer.byteLength(tuple) + 2
		if (tuples.length > 0 && bytes + size > MAX_STATEMENT_BYTES) {
			statements.push(`${head}${tuples.join(',\n')};`)
			tuples = []
			bytes = 0
		}
		tuples.push(tuple)
		bytes += size
	}
	statements.push(`${head}${tuples.join(',\n')};`)
	return statements
}

/** Who stores a stylesheet: the build's stamp (none for the seed's, which no release's code built),
 * and the design's version it was built from, or `'current'` for one that replaces the design
 * whatever its version (the seed's). */
export interface CommandSave {
	stamp: string | null
	madeFromVersion: number | 'current'
}

/**
 * Stores a stylesheet, its token list, what it says about themes and its warnings, as a command's
 * design save, by no tab: the same writes as an admin's (stylesheetWrites, src/domain/siteDesign.ts),
 * the record's first, so its trigger refuses the file if the design was saved since
 * `madeFromVersion`. Tabs open on the old version are refused their next save.
 */
export async function stylesheetSaveSql(
	built: BuiltStylesheet,
	{ stamp, madeFromVersion }: CommandSave,
): Promise<string[]> {
	const version =
		madeFromVersion === 'current'
			? 'made_from_version = version, version = version + 1'
			: `made_from_version = ${madeFromVersion}, version = ${madeFromVersion + 1}`
	return [
		`UPDATE site_design SET ${version}, saved_from = NULL, stylesheet_stamp = ${quote(stamp)}, stylesheet_hash = ${quote(await stylesheetHash(built.css))}, enabled_tokens = ${quote(JSON.stringify(built.enabledTokens))}, published_themes = ${quote(JSON.stringify(built.publishedThemes))}, stylesheet_warnings = ${quote(JSON.stringify(built.warnings))}, build_stop = NULL;`,
		'DELETE FROM stylesheet_pieces;',
		...inserts(
			'stylesheet_pieces',
			cutIntoPieces(built.css).map((css, position) => ({ position, css })),
		),
	]
}
