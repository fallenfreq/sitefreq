// From api/: pnpm test, which builds dist/ first. What the server logs for a thrown value (T-337):
// Cloudflare's logs keep an Error's location only, so it's logged as text with its message; a
// failed query as the database put it, never with the row's values.
import { initTRPC } from '@trpc/server'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { errorForLogs } from '../dist/errorForLogs.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { siteTags } from '../dist/schemas/tag.js'

const SECRET = 'someone@example.com'

// A write the database refuses, its values holding something the logs mustn't.
async function failedWrite() {
	const db = drizzle(createMemoryD1())
	await db.insert(siteTags).values({ name: 'a', slug: 'a' })
	await db.insert(siteTags).values({ name: SECRET, slug: 'a' })
}

test('an error is logged with its name, message and location', () => {
	const logged = errorForLogs(new TypeError('Out of range'))
	assert.match(logged, /^TypeError: Out of range\n\s+at /)
})

test("a failed query is logged as the database put it, without the row's values", async () => {
	const thrown = await failedWrite().then(
		() => assert.fail('the write was taken'),
		(error) => error,
	)
	const logged = errorForLogs(thrown)
	assert.match(logged, /UNIQUE constraint failed: site_tags\.slug/)
	assert.doesNotMatch(logged, new RegExp(SECRET))
})

test("a failed query in a call is logged without tRPC's copy of its values", async () => {
	const t = initTRPC.create()
	const caller = t.router({ write: t.procedure.mutation(failedWrite) }).createCaller({})
	const thrown = await caller.write().then(
		() => assert.fail('the write was taken'),
		(error) => error,
	)
	assert.match(thrown.stack, new RegExp(SECRET), "tRPC's wrapper carries the values")
	const logged = errorForLogs(thrown)
	assert.match(logged, /UNIQUE constraint failed: site_tags\.slug/)
	assert.doesNotMatch(logged, new RegExp(SECRET))
})

test('anything else is logged as it is, for the logs to keep its fields', () => {
	const details = { status: 503 }
	assert.equal(errorForLogs(details), details)
	assert.equal(errorForLogs('refused'), 'refused')
})
