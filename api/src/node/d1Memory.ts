// Minimal Cloudflare D1 binding over node:sqlite, so drizzle's d1 driver can run the API's code
// (the seed, the CSS generator, the routes) in memory — no wrangler, no local D1 files. Used by
// the layout checks (client/e2e/globalSetup.ts), the component preview, the seed and theme check
// commands (seed.ts, checkThemes.ts) and the tests of the API and of sites.
import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue, type SQLOutputValue } from 'node:sqlite'
import { platformMigrations, type Migration } from './migrations.js'

/** What a query gives, as D1 gives it. */
export interface MemoryResult {
	results: Record<string, SQLOutputValue>[]
	success: true
	meta: object
}

/** A statement, as D1's: bound, then run. */
export interface MemoryStatement {
	bind: (...values: unknown[]) => MemoryStatement
	/** Its rows at once, for a batch. */
	allNow: () => MemoryResult
	all: () => Promise<MemoryResult>
	/** Its rows as arrays of values, in the columns' order (two columns may share a name). */
	raw: () => Promise<unknown[]>
	first: (column?: string) => Promise<unknown>
	run: () => Promise<{
		results: []
		success: true
		meta: { changes: number | bigint; last_row_id: number }
	}>
}

/**
 * The D1 binding in memory: what drizzle's d1 driver and the API's code call. Not Workers'
 * `D1Database`, whose methods give whatever type the caller names; drizzle takes it where
 * Workers' types aren't loaded (T-293).
 */
export interface MemoryD1 {
	prepare: (sql: string) => MemoryStatement
	batch: (statements: MemoryStatement[]) => Promise<MemoryResult[]>
	exec: (sql: string) => Promise<{ count: number; duration: number }>
}

// A value as D1 stores it: no undefined, booleans as 0 and 1, dates as their time.
function toParam(value: unknown): SQLInputValue {
	if (value === undefined || value === null) return null
	if (typeof value === 'boolean') return value ? 1 : 0
	if (value instanceof Date) return value.getTime()
	if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'string')
		return value
	// A blob: a Buffer is one too.
	if (value instanceof Uint8Array) return value
	throw new TypeError(`D1 in memory can't store a value of type ${typeof value}`)
}

function statement(db: DatabaseSync, sql: string, params: SQLInputValue[] = []): MemoryStatement {
	const stmt = db.prepare(sql)
	const allNow = (): MemoryResult => {
		stmt.setReturnArrays(false)
		return { results: stmt.all(...params), success: true, meta: {} }
	}
	return {
		bind: (...values) => statement(db, sql, values.map(toParam)),
		allNow,
		all: async () => allNow(),
		async raw() {
			stmt.setReturnArrays(true)
			return stmt.all(...params)
		},
		async first(column) {
			stmt.setReturnArrays(false)
			const row = stmt.get(...params)
			return column ? row?.[column] : (row ?? null)
		},
		async run() {
			const result = stmt.run(...params)
			return {
				results: [],
				success: true,
				meta: { changes: result.changes, last_row_id: Number(result.lastInsertRowid) },
			}
		},
	}
}

/**
 * Applies a migration file as D1 does, in one transaction: SQLite ignores `PRAGMA foreign_keys`
 * inside one, so the keys are checked throughout, as on D1 (docs/database.md, "Migrations").
 * `db`: node:sqlite's database, or the binding below (then await it).
 */
export const applyMigration = (db: DatabaseSync | MemoryD1, file: string) =>
	db.exec(`BEGIN;\n${readFileSync(file, 'utf8')}\nCOMMIT;`)

/** The binding, with `migrations` applied: the platform's (the default) or a site's (siteMigrations). */
export function createMemoryD1(migrations: Migration[] = platformMigrations()): MemoryD1 {
	const db = new DatabaseSync(':memory:')
	for (const { file } of migrations) applyMigration(db, file)
	return {
		prepare: (sql) => statement(db, sql),
		// One transaction, as D1 runs a batch: if a statement fails, none of them stays. The
		// statements run at once, so no other query runs inside it.
		batch: async (statements) => {
			db.exec('BEGIN')
			try {
				const results = statements.map((s) => s.allNow())
				db.exec('COMMIT')
				return results
			} catch (error) {
				// Unless SQLite ended it already (a ROLLBACK conflict clause, for one).
				if (db.isTransaction) db.exec('ROLLBACK')
				throw error
			}
		},
		exec: async (sql) => {
			db.exec(sql)
			return { count: 0, duration: 0 }
		},
	}
}

/** A drizzle database in memory with the platform's migrations applied. */
export async function memoryDatabase() {
	const { drizzle } = await import('drizzle-orm/d1')
	return drizzle(createMemoryD1())
}
