// Minimal Cloudflare D1 binding over node:sqlite, so drizzle's d1 driver can run the API's code
// (the seed, the CSS generator, the routes) in memory — no wrangler, no local D1 files. Used by
// the layout checks (client/e2e/globalSetup.ts), the component preview, the seed script
// (seed.mjs) and the API's tests (api/test).
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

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

export function createMemoryD1(migrationsDir) {
	const db = new DatabaseSync(':memory:')
	// One folder per migration, applied in name order (as wrangler does: api/wrangler.toml).
	const folders = readdirSync(migrationsDir, { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map((entry) => entry.name)
	for (const name of folders.sort())
		db.exec(readFileSync(join(migrationsDir, name, 'migration.sql'), 'utf8'))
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

/** A drizzle database in memory with the api's migrations applied. */
export async function memoryDatabase(apiDir) {
	const { drizzle } = await import('drizzle-orm/d1')
	return drizzle(createMemoryD1(join(apiDir, 'migrations')))
}
