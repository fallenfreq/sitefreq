// From api/: pnpm test, which builds dist/ first. The site's key to its host (T-351, docs/hosting.md,
// "The site's key to its host"): pasted on the Hosting page and kept sealed, unless the host's
// settings set it; the Logs page reads with it.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { readTestAddresses } from './appRoutes.mjs'

const SECRET = 'a'.repeat(32)
const site = { SESSION_SECRET: SECRET, CLOUDFLARE_WORKER_NAME: 'somefreq' }
const KEY = 'the pasted key'

// Cloudflare's API as given: `asked` holds each request's address and key; `accounts` is what the
// accounts call answers, or a status.
let asked
const real = globalThis.fetch
function cloudflare({ accounts = [{ id: 'account-1' }], status = 200 } = {}) {
	asked = []
	globalThis.fetch = async (address, init) => {
		const url = String(address)
		asked.push({ url, key: new Headers(init.headers).get('Authorization') })
		if (url.endsWith('/accounts'))
			return Response.json({ success: status === 200, result: accounts }, { status })
		return Response.json({ success: true, result: { events: { events: [] } } })
	}
}
afterEach(() => {
	globalThis.fetch = real
})

function siteWith({ db = drizzle(createMemoryD1()), roles = ['admin'], env = site } = {}) {
	return appRouter.createCaller({
		db,
		env,
		session: { checkedUser: async () => ({ roles }) },
		appAddresses: readTestAddresses,
	})
}

test('only an admin sees or saves it', async () => {
	cloudflare()
	const visitor = siteWith({ roles: [] })
	await assert.rejects(visitor.adminHosting.get(), { code: 'FORBIDDEN' })
	await assert.rejects(visitor.adminHosting.saveKey({ key: KEY }), { code: 'FORBIDDEN' })
	assert.equal(asked.length, 0)
})

test('a pasted key is checked, kept with its account, shown only by its end, and the Logs page reads with it', async () => {
	cloudflare()
	const d1 = createMemoryD1()
	const admin = siteWith({ db: drizzle(d1) })
	assert.equal((await admin.adminHosting.get()).state, 'none')
	await admin.adminHosting.saveKey({ key: `  ${KEY}\n` })
	assert.deepEqual(asked, [
		{ url: 'https://api.cloudflare.com/client/v4/accounts', key: `Bearer ${KEY}` },
	])
	const shown = await admin.adminHosting.get()
	assert.equal(shown.state, 'saved')
	assert.equal(shown.keyEnd, KEY.slice(-4))
	assert.ok(!JSON.stringify(shown).includes(KEY.slice(-5)), 'no more than its end goes out')
	const sealed = (await d1.prepare('SELECT sealed FROM hosting_key').all()).results
	assert.ok(!sealed[0].sealed.includes(KEY), 'kept sealed')

	cloudflare()
	assert.equal((await admin.adminLogs.list({ problemsOnly: true })).connected, true)
	assert.deepEqual(
		asked.map(({ url, key }) => [url.split('/workers/')[0], key]),
		[
			['https://api.cloudflare.com/client/v4/accounts/account-1', `Bearer ${KEY}`],
		],
	)
})

test('a key Cloudflare refuses, or one reaching several accounts, is said and not saved', async () => {
	const admin = siteWith()
	for (const [answer, message] of [
		[{ status: 401 }, /doesn't know this key/],
		[{ status: 403 }, /refused this key/],
		[{ accounts: [{ id: 'a' }, { id: 'b' }] }, /reaches 2 Cloudflare accounts/],
		[{ accounts: [] }, /reaches 0 Cloudflare accounts/],
	]) {
		cloudflare(answer)
		await assert.rejects(admin.adminHosting.saveKey({ key: KEY }), {
			code: 'PRECONDITION_FAILED',
			message,
		})
	}
	cloudflare({ status: 500 })
	await assert.rejects(admin.adminHosting.saveKey({ key: KEY }), {
		code: 'INTERNAL_SERVER_ERROR',
	})
	assert.equal((await admin.adminHosting.get()).state, 'none')
})

test("the host's settings win as a group over a saved key; one of the two alone says which is missing", async () => {
	cloudflare()
	const db = drizzle(createMemoryD1())
	await siteWith({ db }).adminHosting.saveKey({ key: KEY })
	const host = {
		...site,
		CLOUDFLARE_RUNTIME_TOKEN: 'host key',
		CLOUDFLARE_ACCOUNT_ID: 'account-9',
	}
	const byHost = siteWith({ db, env: host })
	assert.deepEqual(await byHost.adminHosting.get(), {
		state: 'host',
		missing: [],
		words: (await byHost.adminHosting.get()).words,
		keyEnd: ' key',
		keyPage: null,
	})
	await assert.rejects(byHost.adminHosting.saveKey({ key: KEY }), {
		code: 'PRECONDITION_FAILED',
		message: /set in the hosting's settings/,
	})
	cloudflare()
	await byHost.adminLogs.list({ problemsOnly: true })
	assert.deepEqual(
		asked.map(({ url, key }) => [url.split('/workers/')[0], key]),
		[
			['https://api.cloudflare.com/client/v4/accounts/account-9', 'Bearer host key'],
		],
	)

	const { CLOUDFLARE_ACCOUNT_ID: _, ...tokenAlone } = host
	const missing = await siteWith({ db, env: tokenAlone }).adminHosting.get()
	assert.equal(missing.state, 'host-missing')
	assert.deepEqual(missing.missing, ['CLOUDFLARE_ACCOUNT_ID'])
})

test("without the Worker's name it isn't connected, and nothing is saved", async () => {
	cloudflare()
	const admin = siteWith({ env: { SESSION_SECRET: SECRET } })
	assert.deepEqual((await admin.adminHosting.get()).keyPage, null)
	assert.equal((await admin.adminHosting.get()).state, 'not-connected')
	await assert.rejects(admin.adminHosting.saveKey({ key: KEY }), { code: 'PRECONDITION_FAILED' })
	assert.equal(asked.length, 0)
})

test("a saved key that won't open with the site's secret counts as none", async () => {
	cloudflare()
	const db = drizzle(createMemoryD1())
	await siteWith({ db }).adminHosting.saveKey({ key: KEY })
	const otherSecret = siteWith({ db, env: { ...site, SESSION_SECRET: 'b'.repeat(32) } })
	assert.equal((await otherSecret.adminHosting.get()).state, 'none')
	const kept = siteWith({
		db,
		env: { ...site, SESSION_SECRET: 'b'.repeat(32), SESSION_SECRET_PREVIOUS: SECRET },
	})
	assert.equal(
		(await kept.adminHosting.get()).state,
		'saved',
		'the previous secret still opens it',
	)
})

test("the link opens Cloudflare's key page with the Worker's name and the key's permissions", async () => {
	const { keyPage } = await siteWith().adminHosting.get()
	const link = new URL(keyPage)
	assert.equal(link.origin, 'https://dash.cloudflare.com')
	assert.equal(link.searchParams.get('to'), '/:account/api-tokens')
	assert.equal(link.searchParams.get('name'), 'Sitefreq: somefreq')
	assert.deepEqual(JSON.parse(link.searchParams.get('permissionGroupKeys')), [
		{ key: '42ef6300d09f4177b9b2ca522c418847', type: 'read' },
		{ key: '5df633d6b41c42bcaf5b4a62b9d14b64', type: 'edit' },
		{ key: 'e4589eb09e63436686cd64252a3aebeb', type: 'edit' },
	])
})
