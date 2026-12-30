// The page frame every site starts with, which the platform's migrations store, is the platform's own (T-300):
// a migration can't read the client's code, so it writes the blocks' ids itself.
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { platformFrame } from '../src/pageFrames/frames.ts'

const written = (migration) => {
	const [file] = globSync(`../../api/migrations/*_${migration}/migration.sql`, {
		cwd: import.meta.dirname,
	})
	return readFileSync(new URL(file, import.meta.url), 'utf8')
}

test("the frame a site starts with is the platform's own", () => {
	const DOC = /'(\{"type":"doc".*?\})'/g
	const [[, stored]] = written('main_frame').matchAll(DOC)
	const [[, made], [, from]] = written('main_frame_menu').matchAll(DOC)
	assert.equal(from, stored, 'the one it changes is the one stored')
	assert.deepEqual(JSON.parse(made), platformFrame)
})
