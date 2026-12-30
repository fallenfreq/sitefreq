// The page frame every site starts with, which a migration of the platform's stores, is the platform's
// own (T-300): the migration can't read the client's code, so it writes the blocks' ids itself.
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { platformFrame } from '../src/pageFrames/frames.ts'

test("the frame a site starts with is the platform's own", () => {
	const [file] = globSync('../../api/migrations/*_main_frame/migration.sql', {
		cwd: import.meta.dirname,
	})
	const sql = readFileSync(new URL(file, import.meta.url), 'utf8')
	const [, content] = /'(\{"type":"doc".*?\})'/.exec(sql)
	assert.deepEqual(JSON.parse(content), platformFrame)
})
