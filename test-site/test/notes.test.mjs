// From test-site/: pnpm test. The site's calls are read as they are (Node runs TypeScript), the
// platform's from its build (api/dist): `pnpm dev` or its build keeps that up to date.
import { createMemoryD1 } from '@sitefreq/api/d1Memory'
import { siteMigrations } from '@sitefreq/api/migrations'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { testSiteCalls } from '../server/calls.ts'
import { notes } from '../server/schemas/notes.ts'

const siteDir = fileURLToPath(new URL('..', import.meta.url))
const db = drizzle(createMemoryD1(siteMigrations(siteDir)))
const signedOut = { checkedUser: async () => null }
const { testSite } = testSiteCalls.createCaller({ db, session: signedOut, env: {} })

// The site's own call reads the site's own table, made by its migrations after the platform's.
test('the notes are listed, oldest first', async () => {
	assert.deepEqual(await testSite.notes.list(), [])
	await db.insert(notes).values([{ text: 'First' }, { text: 'Second' }])
	const listed = await testSite.notes.list()
	assert.deepEqual(
		listed.map(({ text }) => text),
		['First', 'Second'],
	)
	assert.ok(listed.every(({ createdAt }) => createdAt instanceof Date))
})
