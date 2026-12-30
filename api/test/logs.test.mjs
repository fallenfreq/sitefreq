// From api/: pnpm test, which builds dist/ first. The site's recent logs (T-332): Cloudflare's
// reader, the platform's reading of an entry, and the admins' call.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { logRow } from '../dist/logs/rows.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { cloudflareLogs } from '../dist/providers/cloudflareLogs.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { readTestAddresses } from './appRoutes.mjs'

const settings = {
	CLOUDFLARE_READ_TOKEN: 'read-key',
	CLOUDFLARE_ACCOUNT_ID: 'account-1',
	CLOUDFLARE_WORKER_NAME: 'somefreq',
}
const DAY = 24 * 60 * 60 * 1000

// Events as Cloudflare's answer has them (the trial call, 2026-12-30), newest first.
const event = (n, { level, message = `line ${n}`, source = {}, url } = {}) => ({
	timestamp: 1_800_000_000_000 - n * 1000,
	source: { ...(level ? { level } : {}), message, ...source },
	$metadata: { id: `id-${n}`, message, ...(level ? { level } : {}) },
	$workers: { scriptName: 'somefreq', ...(url ? { event: { request: { url } } } : {}) },
})
const answer = (events) => ({ success: true, result: { events: { events } } })

// Cloudflare's API as given: `asked` holds each request's address, key and body.
let asked
const real = globalThis.fetch
function cloudflare(reply) {
	asked = []
	globalThis.fetch = async (address, init) => {
		asked.push({
			address: String(address),
			key: new Headers(init.headers).get('Authorization'),
			body: JSON.parse(init.body),
		})
		return typeof reply === 'function' ? reply() : Response.json(reply)
	}
}
afterEach(() => {
	globalThis.fetch = real
})

const read = (env = settings, asking = {}) =>
	cloudflareLogs(env).read({ problemsOnly: false, count: 2, older: null, ...asking })

test("without its key, account or Worker the logs aren't connected; the preview's name is optional", () => {
	for (const name of Object.keys(settings))
		assert.equal(cloudflareLogs({ ...settings, [name]: undefined }), null, name)
	assert.notEqual(cloudflareLogs(settings), null)
})

test("it asks for the Worker's live entries of the last 7 days, one more than shown", async () => {
	cloudflare(answer([]))
	const before = Date.now()
	await read()
	const [{ address, key, body }] = asked
	assert.equal(
		address,
		'https://api.cloudflare.com/client/v4/accounts/account-1/workers/observability/telemetry/query',
	)
	assert.equal(key, 'Bearer read-key')
	assert.equal(body.view, 'events')
	assert.equal(body.limit, 3)
	assert.ok(body.timeframe.to >= before && body.timeframe.to <= Date.now())
	assert.equal(body.timeframe.to - body.timeframe.from, 7 * DAY)
	assert.deepEqual(body.parameters.filters, [
		{ key: '$workers.scriptName', operation: 'eq', type: 'string', value: 'somefreq' },
		{ key: '$workers.preview.slug', operation: 'is_null', type: 'string' },
	])
	assert.equal(body.offset, undefined)
})

test("staging asks for its preview's entries; problems only for errors and warnings; older from where the last page ended", async () => {
	cloudflare(answer([]))
	await read(
		{ ...settings, CLOUDFLARE_PREVIEW_NAME: 'staging' },
		{ problemsOnly: true, older: 'id-7' },
	)
	const [{ body }] = asked
	assert.deepEqual(body.parameters.filters.slice(1), [
		{ key: '$workers.preview.slug', operation: 'eq', type: 'string', value: 'staging' },
		{ key: '$metadata.level', operation: 'in', type: 'string', value: 'error,warn' },
	])
	assert.equal(body.offset, 'id-7')
	assert.equal(body.offsetDirection, 'next')
})

test('entries are read as logged: level, text, the fields logged with it, and the request', async () => {
	cloudflare(
		answer([
			event(1, {
				level: 'error',
				message: 'It broke',
				source: { subject: '42' },
				url: 'https://a.test/x',
			}),
			event(2, { level: 'warn' }),
		]),
	)
	const { entries } = await read()
	assert.deepEqual(entries, [
		{
			time: 1_800_000_000_000 - 1000,
			level: 'error',
			message: 'It broke',
			details: { subject: '42' },
			requestAddress: 'https://a.test/x',
		},
		{
			time: 1_800_000_000_000 - 2000,
			level: 'warning',
			message: 'line 2',
			details: {},
			requestAddress: null,
		},
	])
	cloudflare(answer([event(3, { level: 'log' }), event(4)]))
	assert.deepEqual(
		(await read()).entries.map(({ level }) => level),
		['info', 'info'],
		'a console.log line and one with no level are info',
	)
})

test('one more than shown says there are older, from the last one shown', async () => {
	cloudflare(answer([event(1), event(2), event(3)]))
	const page = await read()
	assert.deepEqual(
		page.entries.map(({ message }) => message),
		['line 1', 'line 2'],
	)
	assert.equal(page.older, 'id-2')
	cloudflare(answer([event(1), event(2)]))
	assert.equal((await read()).older, null)
})

test('a refused key says so; any other refusal is a failure', async () => {
	for (const status of [401, 403]) {
		cloudflare(() => Response.json({ success: false }, { status }))
		await assert.rejects(read(), {
			name: 'LogsRefused',
			message: /refused the site's logs key/,
		})
	}
	cloudflare(() =>
		Response.json({ success: false, errors: [{ message: 'Bad query' }] }, { status: 400 }),
	)
	await assert.rejects(read(), (error) => error.name === 'Error' && /400/.test(error.message))
})

test("a browser's report is from the browser, at the page it was on; any other entry the server's", () => {
	const entry = {
		time: 1,
		level: 'error',
		message: 'Cannot read properties',
		requestAddress: 'https://a.test/problem-reports',
	}
	assert.deepEqual(
		logRow({
			...entry,
			details: { from: 'browser', address: 'https://a.test/admin/pages', stack: 'at x' },
		}),
		{
			time: 1,
			level: 'error',
			from: 'browser',
			message: 'Cannot read properties',
			address: 'https://a.test/admin/pages',
		},
	)
	assert.deepEqual(logRow({ ...entry, details: { address: 'https://a.test/elsewhere' } }), {
		time: 1,
		level: 'error',
		from: 'server',
		message: 'Cannot read properties',
		address: 'https://a.test/problem-reports',
	})
})

function site({ roles = ['admin'], env = settings } = {}) {
	return appRouter.createCaller({
		db: drizzle(createMemoryD1()),
		env,
		session: { checkedUser: async () => ({ roles }) },
		appAddresses: readTestAddresses,
	})
}

test('only an admin reads them', async () => {
	cloudflare(answer([]))
	await assert.rejects(site({ roles: [] }).adminLogs.list({ problemsOnly: true }), {
		code: 'FORBIDDEN',
	})
	assert.equal(asked.length, 0)
})

test("a site without the settings says its logs aren't connected", async () => {
	cloudflare(answer([]))
	assert.deepEqual(await site({ env: {} }).adminLogs.list({ problemsOnly: true }), {
		connected: false,
	})
	assert.equal(asked.length, 0)
})

test("the rows come a page at a time, and a refused key's words reach the page", async () => {
	cloudflare(answer([event(1, { source: { from: 'browser', address: 'https://a.test/p' } })]))
	assert.deepEqual(await site().adminLogs.list({ problemsOnly: false }), {
		connected: true,
		rows: [
			{
				time: 1_800_000_000_000 - 1000,
				level: 'info',
				from: 'browser',
				message: 'line 1',
				address: 'https://a.test/p',
			},
		],
		older: null,
	})
	assert.equal(asked[0].body.limit, 51)
	cloudflare(() => Response.json({ success: false }, { status: 403 }))
	await assert.rejects(site().adminLogs.list({ problemsOnly: true }), {
		code: 'PRECONDITION_FAILED',
		message: /refused the site's logs key/,
	})
})
