// From api/: node --test 'test/*.test.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { comments, platformMigrations, semicolonsInComments } from '../dist/node/migrations.js'

// Live D1 splits a migration at each `;` without seeing comments (docs/database.md,
// "Migrations"). A site's are checked as they're gathered (src/node/gatherMigrations.ts).
test('no platform migration has a ; in a comment', () => {
	for (const { path, file } of platformMigrations())
		assert.deepEqual(semicolonsInComments(readFileSync(file, 'utf8')), [], path)
})

test('comments are found outside quotes only', () => {
	assert.deepEqual(comments('SELECT \';--\', `/*`; -- a\n/* b; */ SELECT "--" -- c'), [
		'-- a\n',
		'/* b; */',
		'-- c',
	])
})
