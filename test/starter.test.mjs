// From the repo's root: pnpm test. The starter's sources (starter/build.mjs): each test-site file
// is taken, the starter's own or left out, and the starter binds and runs on what test-site does.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { starterProblems } from '../starter/build.mjs'

test("the starter's sources agree with test-site's", () => {
	assert.deepEqual(starterProblems(), [])
})
