// From somefreq/: pnpm test.
import { siteMigrations } from '@sitefreq/api/migrations'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const somefreqDir = fileURLToPath(new URL('..', import.meta.url))

// The server joins Somefreq's calls to the platform's as it starts, and tRPC refuses a name both
// use: a clash stops it here rather than live.
test("the server starts, Somefreq's calls joined to the platform's", async () => {
	const { default: server } = await import('../server/index.ts')
	assert.equal(typeof server.fetch, 'function')
})

// The in-memory test database applies the migrations in the order the list gives; wrangler
// applies gathered/ in its own (numbered folders first). They must agree.
test('the migrations are listed in the order wrangler applies them', () => {
	const gathered = spawnSync('pnpm', ['exec', 'sitefreq-migrations'], { cwd: somefreqDir })
	assert.equal(gathered.status, 0, gathered.stderr.toString())
	const empty = mkdtempSync(join(tmpdir(), 'somefreq-d1-'))
	try {
		const listed = spawnSync(
			'pnpm',
			[
				'exec',
				'wrangler',
				'd1',
				'migrations',
				'list',
				'DB',
				'--local',
				'--persist-to',
				empty,
			],
			{ cwd: somefreqDir, encoding: 'utf8' },
		)
		assert.equal(listed.status, 0, listed.stderr)
		const names = [...listed.stdout.matchAll(/│ (\S+\/migration\.sql) +│/g)].map((m) => m[1])
		assert.deepEqual(
			names,
			siteMigrations(somefreqDir).map(({ path }) => path),
		)
	} finally {
		rmSync(empty, { recursive: true, force: true })
	}
})
