// From somefreq/: pnpm test. Somefreq's calls are read as they are (Node runs TypeScript), the
// platform's from its build (api/dist): `pnpm dev` or its build keeps that up to date.
import { createMemoryD1 } from '@sitefreq/api/d1Memory'
import { siteMigrations } from '@sitefreq/api/migrations'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { somefreqCalls } from '../server/calls.ts'

const somefreqDir = fileURLToPath(new URL('..', import.meta.url))
const db = drizzle(createMemoryD1(siteMigrations(somefreqDir)))
const signedIn = { checkedUser: async () => ({ roles: [] }) }
const { somefreq } = somefreqCalls.createCaller({ db, session: signedIn, env: {} })

// An update could send a marker's tags whole, replacing the ones it had (docs/database.md, "A
// write sends only what changed"); nothing sent them, as tags are added and taken off one at a time.
test("a marker's update changes its fields, and is refused its tags", async () => {
	const { marker } = await somefreq.mapMarker.insert({
		title: 'Kept',
		lat: 1,
		lng: 1,
		tags: ['a', 'b'],
	})
	const markerId = marker.mapMarkersId
	await assert.rejects(somefreq.mapMarker.update({ markerId, tags: ['c'] }), {
		code: 'BAD_REQUEST',
	})
	await somefreq.mapMarker.update({ markerId, title: '  Renamed ' })
	const [after] = await somefreq.mapMarker.select({ search: markerId })
	assert.equal(after?.title, 'Renamed')
	assert.deepEqual([...(after?.tags ?? [])].sort(), ['a', 'b'])
})

// Without its key only the map stops, and says why; nothing else reads it.
test('the map says when it has no key, and gives the one it has', async () => {
	await assert.rejects(somefreq.keys.googleMapsApiKey(), {
		code: 'PRECONDITION_FAILED',
		message: "The map isn't set up: it has no Google Maps key.",
	})
	const env = { GOOGLE_MAPS_API_KEY: 'a key' }
	const withKey = somefreqCalls.createCaller({ db, session: signedIn, env })
	assert.equal(await withKey.somefreq.keys.googleMapsApiKey(), 'a key')
})
