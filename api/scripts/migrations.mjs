// A site's migrations: the platform's and the site's own, applied to the site's one database
// (docs/database.md, "Migrations"). Each owner's keep a folder of their own, as Django keeps each
// app's: the platform's at the top, the site's under its package's name. `gatherMigrations` copies
// them into the site's gathered/, which its wrangler.toml applies, and wrangler records each by
// its path there. The in-memory test database applies the same list (d1Memory.mjs).
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const platformDir = join(dirname(dirname(fileURLToPath(import.meta.url))), 'migrations')

// One folder per migration, by name, as drizzle-kit writes them.
const namesIn = (dir) =>
	existsSync(dir)
		? readdirSync(dir, { withFileTypes: true })
				.filter((entry) => entry.isDirectory())
				.map((entry) => entry.name)
				.sort()
		: []

const migrationsOf = (dir, folder) =>
	namesIn(dir).map((name) => ({
		path: [folder, name, 'migration.sql'].filter(Boolean).join('/'),
		file: join(dir, name, 'migration.sql'),
	}))

/** The platform's own migrations, in order: all a test of the platform alone needs. */
export const platformMigrations = () => migrationsOf(platformDir, '')

/**
 * A site's migrations, in the order they're applied: the platform's, then the site's own (its
 * `migrations/`), each by name. `path` is the one in gathered/; `file`, where it's read from.
 */
export function siteMigrations(siteDir) {
	const { name } = JSON.parse(readFileSync(join(siteDir, 'package.json'), 'utf8'))
	return [...platformMigrations(), ...migrationsOf(join(siteDir, 'migrations'), name)]
}

/** Writes the site's gathered/ afresh, and returns what's in it. */
export function gatherMigrations(siteDir) {
	const gathered = join(siteDir, 'gathered')
	rmSync(gathered, { recursive: true, force: true })
	const migrations = siteMigrations(siteDir)
	for (const { path, file } of migrations) cpSync(file, join(gathered, path))
	return migrations
}

const QUOTE_ENDS = { "'": "'", '"': '"', '`': '`', '[': ']' }

/** A SQL text's comments: from `--` to the line's end, and from `/*` to `*\/`, outside quotes. */
export function comments(sql) {
	const found = []
	let i = 0
	while (i < sql.length) {
		const quoteEnd = QUOTE_ENDS[sql[i]]
		const [open, close] = quoteEnd
			? [sql[i], quoteEnd]
			: sql.startsWith('--', i)
				? ['--', '\n']
				: sql.startsWith('/*', i)
					? ['/*', '*/']
					: []
		if (!open) {
			i++
			continue
		}
		const end = sql.indexOf(close, i + open.length)
		const next = end === -1 ? sql.length : end + close.length
		if (!quoteEnd) found.push(sql.slice(i, next))
		i = next
	}
	return found
}

/**
 * What would stop a migration on live D1: a `;` in a comment. Live splits the SQL at each `;`
 * without seeing comments, so it leaves a piece with no statement and the migration fails there
 * ("SQL code did not contain a statement"); locally wrangler splits it itself, so only live shows it.
 */
export const semicolonsInComments = (sql) => comments(sql).filter((text) => text.includes(';'))
