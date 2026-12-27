// A site's migrations: the platform's and the site's own, applied to the site's one database
// (docs/database.md, "Migrations"). Each owner's keep a folder of their own, as Django keeps each
// app's: the platform's at the top, the site's under its package's name. `gatherMigrations` copies
// them into the site's gathered/, which its wrangler.toml applies, and wrangler records each by
// its path there. The in-memory test database applies the same list (d1Memory.ts).
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

// The api's migrations/, from this file in src/node/ or dist/node/.
const platformDir = fileURLToPath(new URL('../../migrations/', import.meta.url))

/** A migration: its path in a site's gathered/, and the file it's read from. */
export interface Migration {
	path: string
	file: string
}

// One folder per migration, by name, as drizzle-kit writes them.
const namesIn = (dir: string) =>
	existsSync(dir)
		? readdirSync(dir, { withFileTypes: true })
				.filter((entry) => entry.isDirectory())
				.map((entry) => entry.name)
				.sort()
		: []

const migrationsOf = (dir: string, folder: string): Migration[] =>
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
export function siteMigrations(siteDir: string): Migration[] {
	const { name } = z
		.object({
			name: z
				.string()
				.min(1, "A site's package.json names it: its migrations' folder is its name"),
		})
		.parse(JSON.parse(readFileSync(join(siteDir, 'package.json'), 'utf8')))
	return [...platformMigrations(), ...migrationsOf(join(siteDir, 'migrations'), name)]
}

/** Writes the site's gathered/ afresh, and returns what's in it. */
export function gatherMigrations(siteDir: string): Migration[] {
	const gathered = join(siteDir, 'gathered')
	rmSync(gathered, { recursive: true, force: true })
	const migrations = siteMigrations(siteDir)
	for (const { path, file } of migrations) cpSync(file, join(gathered, path))
	return migrations
}

const QUOTE_ENDS: Partial<Record<string, string>> = { "'": "'", '"': '"', '`': '`', '[': ']' }

// What starts at `i`: a quote or a comment, with what ends it; else nothing.
function openedAt(sql: string, i: number) {
	const char = sql.charAt(i)
	const quoteEnd = QUOTE_ENDS[char]
	if (quoteEnd) return { open: char, close: quoteEnd, comment: false }
	if (sql.startsWith('--', i)) return { open: '--', close: '\n', comment: true }
	if (sql.startsWith('/*', i)) return { open: '/*', close: '*/', comment: true }
	return null
}

/** A SQL text's comments: from `--` to the line's end, and from `/*` to `*\/`, outside quotes. */
export function comments(sql: string): string[] {
	const found: string[] = []
	let i = 0
	while (i < sql.length) {
		const opened = openedAt(sql, i)
		if (!opened) {
			i++
			continue
		}
		const end = sql.indexOf(opened.close, i + opened.open.length)
		const next = end === -1 ? sql.length : end + opened.close.length
		if (opened.comment) found.push(sql.slice(i, next))
		i = next
	}
	return found
}

/**
 * What would stop a migration on live D1: a `;` in a comment. Live splits the SQL at each `;`
 * without seeing comments, so it leaves a piece with no statement and the migration fails there
 * ("SQL code did not contain a statement"); locally wrangler splits it itself, so only live shows it.
 */
export const semicolonsInComments = (sql: string) =>
	comments(sql).filter((text) => text.includes(';'))
