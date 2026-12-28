// The pre-push guard: a push to a target is refused unless it's the lane's own.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { repos } from './repos.ts'

const GUARD = join(import.meta.dirname, '../src/prePush.ts')
const made = repos({ checks: 'checks.yml', targets: { main: { move: 'fast-forward' } } })
after(() => made.done())
const session = made.clone('session')

// git's line for a push of one ref, as the hook reads it.
const push = (ref: string, env: Record<string, string> = {}) =>
	spawnSync(process.execPath, [GUARD], {
		cwd: session,
		input: `refs/heads/x 1111 ${ref} 2222\n`,
		encoding: 'utf8',
		env: { ...process.env, ...env },
	})

test('a push to a target is refused, with the way in', () => {
	const refused = push('refs/heads/main')
	assert.equal(refused.status, 1)
	assert.match(refused.stderr, /main takes changes only through its lane: `pnpm land`/)
})

test('a push to any other branch, and the lane’s own push, go through', () => {
	assert.equal(push('refs/heads/my-work').status, 0)
	assert.equal(push('refs/heads/main', { LAND_PUSH: '1' }).status, 0)
})
