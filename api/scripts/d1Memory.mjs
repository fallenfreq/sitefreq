// Minimal Cloudflare D1 binding over node:sqlite, so drizzle's d1 driver can run the API's code
// (the seed, the CSS generator, the routes) in memory — no wrangler, no local D1 files. Used by
// the layout checks (client/e2e/globalSetup.ts), the component preview, the seed script
// (seed.mjs) and the tests of the API and of sites.
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { platformMigrations } from './migrations.mjs'

const toParam = (v) => {
	if (v === undefined) return null
	if (typeof v === 'boolean') return v ? 1 : 0
	if (v instanceof Date) return v.getTime()
	return v
}

function statement(db, sql, params = []) {
	const stmt = db.prepare(sql)
	const allNow = () => {
		stmt.setReturnArrays(false)
		return { results: stmt.all(...params), success: true, meta: {} }
	}
	return {
		bind: (...p) => statement(db, sql, p.map(toParam)),
		allNow,
		all: async () => allNow(),
		async raw() {
			stmt.setReturnArrays(true)
			return stmt.all(...params)
		},
		async first(col) {
			stmt.setReturnArrays(false)
			const row = stmt.get(...params)
			return col ? row?.[col] : (row ?? null)
		},
		async run() {
			const r = stmt.run(...params)
			return {
				results: [],
				success: true,
				meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) },
			}
		},
	}
}

/**
 * Applies a migration file as D1 does, in one transaction: SQLite ignores `PRAGMA foreign_keys`
 * inside one, so the keys are checked throughout, as on D1 (docs/database.md, "Migrations").
 * `db`: node:sqlite's database, or the binding below (then await it).
 */
export const applyMigration = (db, file) =>
	db.exec(`BEGIN;\n${readFileSync(file, 'utf8')}\nCOMMIT;`)

// `migrations`: the platform's (platformMigrations) or a site's (siteMigrations), in order.
export function createMemoryD1(migrations = platformMigrations()) {
	const db = new DatabaseSync(':memory:')
	for (const { file } of migrations) applyMigration(db, file)
	return {
		prepare: (sql) => statement(db, sql),
		// One transaction, as D1 runs a batch: if a statement fails, none of them stays. The
		// statements run at once, so no other query runs inside it.
		batch: async (stmts) => {
			db.exec('BEGIN')
			try {
				const results = stmts.map((s) => s.allNow())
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
