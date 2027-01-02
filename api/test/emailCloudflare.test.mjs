// From api/: pnpm test, which builds dist/ first. Sending with Cloudflare's own email (T-342): offered
// with the site's `send_email` binding, sent through it with no key, and set up on the Email page with
// the site's key, on Cloudflare's API as faked here. email.test.mjs has the mail account.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { getCACertificates, setDefaultCACertificates } from 'node:tls'
import { reportFailedDeployment } from '../dist/deployments/failedDeployment.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { readTestAddresses } from './appRoutes.mjs'
import { makeCertificate, PASSWORD, SENDS_FROM, startMailServer } from './mailServer.mjs'

const SECRET = { SESSION_SECRET: 'a secret of at least 32 characters' }
const WORKER = { ...SECRET, CLOUDFLARE_WORKER_NAME: 'somefreq' }
// The key set in the host's settings.
const HOST_KEY = { CLOUDFLARE_RUNTIME_TOKEN: 'the key', CLOUDFLARE_ACCOUNT_ID: 'account-1' }
const NOT_IN_CONFIG = `Cloudflare's email isn't in the site's config: docs/hosting.md, "Email".`
const SETTINGS = 'https://dash.cloudflare.com/?to=/:account/email-service/sending'
const from = { fromName: 'My shop', fromAddress: SENDS_FROM }
const ADMIN = 'admin@example.test'

// Cloudflare's API as faked: its zones by name, each zone's domains turned on for sending, their
// records' status, and the account's addresses (confirmed or not), listed `PAGE` at a time. `asked`
// holds each call; `status` answers every call with a refusal, `addressesRefused` only an address's
// registration, with a 403.
const PAGE = 2
let cloudflare
const real = globalThis.fetch
function fakeCloudflare({
	zones = { 'example.test': 'zone-1', 'other.test': 'zone-2' },
	sending = ['example.test'],
	dns = 'ready',
	addresses = [{ email: ADMIN, verified: '2027-01-01T00:00:00Z' }],
	status,
	addressesRefused = false,
} = {}) {
	cloudflare = {
		sending: sending.map((name) => ({ zone: 'zone-1', name })),
		dns,
		addresses,
		asked: [],
	}
	globalThis.fetch = async (address, init = {}) => {
		const url = new URL(String(address))
		const path = url.pathname.replace('/client/v4', '')
		const method = init.method ?? 'GET'
		const body = init.body === undefined ? undefined : JSON.parse(init.body)
		const key = new Headers(init.headers).get('Authorization')
		cloudflare.asked.push({
			method,
			path,
			query: Object.fromEntries(url.searchParams),
			key,
			body,
		})
		if (status) return Response.json({ success: false }, { status })
		if (path === '/accounts') return Response.json({ result: [{ id: 'account-1' }] })
		if (path === '/zones') {
			const zone =
				url.searchParams.get('account.id') === 'account-1'
				&& zones[url.searchParams.get('name')]
			return Response.json({
				result: zone ? [{ id: zone, name: url.searchParams.get('name') }] : [],
			})
		}
		const sendingIn = path.match(/^\/zones\/([^/]+)\/email\/sending\/subdomains$/)
		if (sendingIn && method === 'POST') {
			cloudflare.sending.push({ zone: sendingIn[1], name: body.name })
			return Response.json({ result: { name: body.name, tag: body.name, enabled: true } })
		}
		if (sendingIn)
			return Response.json({
				result: cloudflare.sending
					.filter(({ zone }) => zone === sendingIn[1])
					.map(({ name }) => ({ name, tag: name, enabled: true })),
			})
		if (/\/email\/sending\/subdomains\/[^/]+\/dns\/status$/.test(path))
			return Response.json({ result: { status: cloudflare.dns, records: [], errors: [] } })
		if (path === '/accounts/account-1/email/routing/addresses' && method === 'POST') {
			if (addressesRefused) return Response.json({ success: false }, { status: 403 })
			const known = cloudflare.addresses.find(({ email }) => email === body.email)
			if (known?.verified) return Response.json({ result: known })
			if (known?.sentAt)
				return Response.json(
					{ success: false, errors: [{ code: 2025, message: 'sent too recently' }] },
					{ status: 400 },
				)
			if (known) known.sentAt = Date.now()
			else
				cloudflare.addresses.push({ email: body.email, verified: null, sentAt: Date.now() })
			return Response.json({ result: { email: body.email, verified: null } })
		}
		if (path === '/accounts/account-1/email/routing/addresses') {
			const page = Number(url.searchParams.get('page'))
			const shown = cloudflare.addresses.slice((page - 1) * PAGE, page * PAGE)
			return Response.json({
				result: shown.map(({ email, verified }) => ({ email, verified })),
				result_info: { page, per_page: PAGE, total_count: cloudflare.addresses.length },
			})
		}
		return Response.json({ success: false }, { status: 404 })
	}
}
const posted = () => cloudflare.asked.filter(({ method }) => method === 'POST')
afterEach(() => {
	globalThis.fetch = real
})

// The site's binding, as faked: it keeps what it's sent, or refuses with Cloudflare's code.
function binding(refusal) {
	const sent = []
	return {
		sent,
		async send(message) {
			if (refusal) throw Object.assign(new Error('refused'), { code: refusal })
			sent.push(message)
			return { messageId: '<1@example.test>' }
		},
	}
}

function site({
	db = drizzle(createMemoryD1()),
	env = { ...WORKER, ...HOST_KEY, EMAIL: binding() },
} = {}) {
	const calls = appRouter.createCaller({
		db,
		env,
		appAddresses: readTestAddresses,
		session: { checkedUser: async () => ({ roles: ['admin'], email: ADMIN }) },
	})
	const setUp = (change = {}) =>
		calls.adminEmail.setUp({ sentWith: 'cloudflare', ...from, ...change })
	return { db, env, calls: calls.adminEmail, hosting: calls.adminHosting, setUp }
}
const refusal = (code, message) => (error) => {
	assert.equal(error.code, code)
	if (message instanceof RegExp) assert.match(error.message, message)
	else assert.equal(error.message, message)
	return true
}

// A mail server, for switching between the two ways. A refusal's log lines are kept out of the
// output.
let certificate, server, warned
const trusted = getCACertificates('default')
const realWarn = console.warn
before(() => {
	certificate = makeCertificate()
})
after(() => certificate.remove())
beforeEach(async () => {
	warned = []
	console.warn = (...words) => warned.push(words.join(' '))
	setDefaultCACertificates([...trusted, certificate.authority])
	server = await startMailServer(certificate)
})
afterEach(async () => {
	console.warn = realWarn
	setDefaultCACertificates(trusted)
	await server.stop()
})
const mailAccount = () => ({ server: 'localhost', port: server.port, userName: 'shop' })

test("Cloudflare is offered only when the site's config has the binding", async () => {
	fakeCloudflare()
	assert.deepEqual((await site().calls.get()).ways, ['cloudflare', 'mailAccount'])
	assert.deepEqual((await site({ env: { ...WORKER, ...HOST_KEY } }).calls.get()).ways, [
		'mailAccount',
	])
	assert.deepEqual(cloudflare.asked, [])
})

test('set up, it saves Cloudflare and lets whoever set it up be sent to', async () => {
	fakeCloudflare()
	const { calls, setUp } = site()
	await setUp()
	assert.deepEqual((await calls.get()).settings, {
		isOn: true,
		sentWith: 'cloudflare',
		...from,
		mailAccount: null,
	})
	assert.deepEqual(await calls.state(), { state: { ready: true }, waiting: null })
	// The domain was on and the address confirmed, so nothing was changed.
	assert.deepEqual(posted(), [])
	assert.ok(cloudflare.asked.every(({ key }) => key === 'Bearer the key'))
	assert.deepEqual(cloudflare.asked[0].query, { name: 'example.test', 'account.id': 'account-1' })
})

test('set up turns the domain on when it is off, in its zone or its nearest parent', async () => {
	fakeCloudflare({ sending: [] })
	await site().setUp()
	assert.deepEqual(posted(), [
		{
			method: 'POST',
			path: '/zones/zone-1/email/sending/subdomains',
			query: {},
			key: 'Bearer the key',
			body: { name: 'example.test' },
		},
	])
	fakeCloudflare({ sending: [] })
	await site().setUp({ fromAddress: 'shop@mail.example.test' })
	assert.deepEqual(
		cloudflare.asked.filter(({ path }) => path === '/zones').map(({ query }) => query.name),
		['mail.example.test', 'example.test'],
	)
	assert.deepEqual(posted()[0].body, { name: 'mail.example.test' })
})

test("a From address whose domain isn't on the site's account is refused, and nothing saved", async () => {
	fakeCloudflare()
	const { calls, setUp } = site()
	await assert.rejects(
		setUp({ fromAddress: 'shop@gmail.test' }),
		refusal(
			'PRECONDITION_FAILED',
			"The From address's domain, gmail.test, must be on the site's Cloudflare account to send from it.",
		),
	)
	assert.equal((await calls.get()).settings, null)
})

// Refused as the page words it everywhere: why the site's key to its host can't be used.
const keyProblem = (problem) => (error) => {
	assert.equal(error.code, 'PRECONDITION_FAILED')
	assert.deepEqual(error.cause.problem, problem)
	return true
}
const REFUSED =
	"Cloudflare refused the site's key: it lacks a permission the site uses, or is for another account"

test('set up without a key says so; a refused key says where it was set; nothing is saved', async () => {
	fakeCloudflare()
	const db = drizzle(createMemoryD1())
	const noKey = site({ db, env: { ...WORKER, EMAIL: binding() } })
	await assert.rejects(noKey.setUp(), keyProblem({ why: 'none' }))
	assert.equal((await noKey.calls.get()).settings, null)

	fakeCloudflare({ status: 403 })
	await assert.rejects(
		site().setUp(),
		keyProblem({ why: 'refused', refusal: REFUSED, setInHost: true }),
	)
	fakeCloudflare()
	await noKey.hosting.saveKey({ key: 'the pasted key' })
	fakeCloudflare({ status: 403 })
	await assert.rejects(
		noKey.setUp(),
		keyProblem({ why: 'refused', refusal: REFUSED, setInHost: false }),
	)
	assert.equal((await noKey.calls.get()).settings, null)
})

test('a registration refused leaves nothing saved: setting up, switching way or saving who gets alerts', async () => {
	fakeCloudflare({ addresses: [], addressesRefused: true })
	const db = drizzle(createMemoryD1())
	const { calls } = site({ db })
	const refused = keyProblem({ why: 'refused', refusal: REFUSED, setInHost: true })
	await assert.rejects(calls.setUp({ sentWith: 'cloudflare', ...from }), refused)
	assert.equal((await calls.get()).settings, null)
	await calls.setUp({ sentWith: 'mailAccount', ...mailAccount(), password: PASSWORD, ...from })
	await assert.rejects(calls.changeWay({ sentWith: 'cloudflare' }), refused)
	assert.equal((await calls.get()).settings.sentWith, 'mailAccount')
	// The domain was ready both times, so each refusal was the admin's address's registration.
	assert.deepEqual(
		posted().map(({ path }) => path),
		Array(2).fill('/accounts/account-1/email/routing/addresses'),
	)
	fakeCloudflare()
	await calls.changeWay({ sentWith: 'cloudflare' })
	fakeCloudflare({ addressesRefused: true })
	await assert.rejects(
		calls.savePeople({ kind: 'siteProblem', addresses: ['someone@example.test'] }),
		refused,
	)
	assert.deepEqual((await calls.get()).people.siteProblem, [ADMIN])
})

test('the state says why it is not ready, as a state, with a link only where there is something to do', async () => {
	fakeCloudflare()
	const db = drizzle(createMemoryD1())
	await site({ db }).setUp()
	const stateOf = async (env) => (await site({ db, env }).calls.state()).state
	const withBinding = { ...WORKER, EMAIL: binding() }

	cloudflare.dns = 'unconfigured'
	assert.deepEqual(await stateOf(), { ready: false, words: 'Not ready yet', hostLink: null })
	for (const dns of ['misconfigured', 'unlocked']) {
		cloudflare.dns = dns
		assert.deepEqual(await stateOf(), {
			ready: false,
			words: 'Not ready yet: a DNS record is in the way',
			hostLink: { words: "See Cloudflare's email sending settings", address: SETTINGS },
		})
	}
	for (const [env, keyProblem] of [
		[withBinding, { why: 'none' }],
		[{ ...withBinding, CLOUDFLARE_ACCOUNT_ID: 'account-1' }, { why: 'host-missing' }],
		[{ ...SECRET, EMAIL: binding() }, { why: 'not-connected' }],
	])
		assert.deepEqual(await stateOf(env), { ready: false, keyProblem })
	fakeCloudflare({ status: 401 })
	assert.deepEqual(await stateOf(), {
		ready: false,
		keyProblem: {
			why: 'refused',
			refusal: "Cloudflare doesn't know the site's key: it may have been deleted",
			setInHost: true,
		},
	})
})

test("the page loads with Cloudflare's API down; only the state fails", async () => {
	fakeCloudflare()
	const { calls, setUp } = site()
	await setUp()
	globalThis.fetch = async () => {
		throw new TypeError('fetch failed')
	}
	assert.equal((await calls.get()).settings.sentWith, 'cloudflare')
	await assert.rejects(calls.state(), { code: 'INTERNAL_SERVER_ERROR' })
	fakeCloudflare({ status: 500 })
	await assert.rejects(calls.state(), { code: 'INTERNAL_SERVER_ERROR' })
})

test('a test and a failed deployment go through the binding, with no key at all', async () => {
	fakeCloudflare()
	const db = drizzle(createMemoryD1())
	await site({ db }).setUp()
	const EMAIL = binding()
	const env = { EMAIL }
	globalThis.fetch = async () => assert.fail('no call to Cloudflare')
	assert.deepEqual(await site({ db, env }).calls.sendTest(), { sentTo: [ADMIN] })
	await reportFailedDeployment(db, env, {
		to: 'live',
		branch: 'main',
		commit: '0123456789',
		commitMessage: 'A change',
		logAddress: 'https://dash.example.test/log',
	})
	assert.deepEqual(
		EMAIL.sent.map(({ subject }) => subject),
		['Test email from My site', 'My site: a deployment to live failed'],
	)
	assert.deepEqual(EMAIL.sent[0], {
		from: { name: 'My shop', email: SENDS_FROM },
		to: [ADMIN],
		subject: 'Test email from My site',
		text: 'My site can send email. Nothing needs doing.',
	})
})

test("each of the binding's refusals reads as words; anything else is a fault", async () => {
	fakeCloudflare()
	const db = drizzle(createMemoryD1())
	await site({ db }).setUp()
	for (const [code, words] of [
		['E_SENDER_DOMAIN_NOT_CONFIGURED', /save From again to turn it on/],
		['E_EMAIL_SENDING_NOT_READY', /isn't ready to send .* yet/],
		['E_RECIPIENT_NOT_ALLOWED', /only to addresses that are confirmed/],
		['E_RECIPIENT_PLAN_RESTRICTED', /plan sends only to addresses that are confirmed/],
	])
		await assert.rejects(
			site({ db, env: { EMAIL: binding(code) } }).calls.sendTest(),
			refusal('PRECONDITION_FAILED', words),
		)
	await assert.rejects(site({ db, env: { EMAIL: binding('E_INTERNAL') } }).calls.sendTest(), {
		code: 'INTERNAL_SERVER_ERROR',
	})
})

test('a saved Cloudflare way without the binding still shows, and says why it sends nothing', async () => {
	fakeCloudflare()
	const db = drizzle(createMemoryD1())
	await site({ db }).setUp()
	const { calls } = site({ db, env: { ...WORKER, ...HOST_KEY } })
	const shown = await calls.get()
	assert.deepEqual(shown.ways, ['mailAccount'])
	assert.equal(shown.settings.sentWith, 'cloudflare')
	assert.deepEqual(await calls.state(), {
		state: { ready: false, words: NOT_IN_CONFIG, hostLink: null },
		waiting: null,
	})
	await assert.rejects(calls.sendTest(), refusal('PRECONDITION_FAILED', NOT_IN_CONFIG))
})

test('alerts addresses wait until confirmed, read across pages, and saving one sends its link', async () => {
	fakeCloudflare({
		addresses: [
			{ email: 'a@example.test', verified: '2027-01-01T00:00:00Z' },
			{ email: 'b@example.test', verified: '2027-01-01T00:00:00Z' },
			{ email: ADMIN, verified: '2027-01-01T00:00:00Z' },
		],
	})
	const { calls, setUp } = site()
	await setUp()
	assert.equal((await calls.state()).waiting, null)
	await calls.savePeople({ kind: 'siteProblem', addresses: ['someone@example.test'] })
	assert.deepEqual(posted().at(-1).body, { email: 'someone@example.test' })
	assert.deepEqual((await calls.state()).waiting, {
		addresses: ['someone@example.test'],
		words: 'Waiting for you to confirm: Cloudflare has emailed a link',
	})
	// Saved again within a few minutes, Cloudflare says it's too soon: the first link still works.
	await calls.savePeople({ kind: 'siteProblem', addresses: ['someone@example.test'] })
	cloudflare.addresses.at(-1).verified = '2027-01-01T01:00:00Z'
	assert.equal((await calls.state()).waiting, null)
	const pages = cloudflare.asked.filter(
		({ path, method }) => path.endsWith('/addresses') && method === 'GET',
	)
	assert.ok(pages.some(({ query }) => query.page === '2'))
})

test('changing From turns its domain on, and a domain not on the account is refused', async () => {
	fakeCloudflare()
	const { calls, setUp } = site()
	await setUp()
	await calls.saveFrom({ ...from, fromAddress: 'shop@other.test' })
	assert.deepEqual(posted().at(-1), {
		method: 'POST',
		path: '/zones/zone-2/email/sending/subdomains',
		query: {},
		key: 'Bearer the key',
		body: { name: 'other.test' },
	})
	assert.equal((await calls.get()).settings.fromAddress, 'shop@other.test')
	await assert.rejects(
		calls.saveFrom({ ...from, fromAddress: 'shop@gmail.test' }),
		refusal('PRECONDITION_FAILED', /gmail\.test, must be on the site's Cloudflare account/),
	)
	assert.equal((await calls.get()).settings.fromAddress, 'shop@other.test')
})

test('switching to Cloudflare lets the alerts addresses be sent to; back to the mail account keeps its password', async () => {
	fakeCloudflare({ addresses: [] })
	const { calls } = site()
	await calls.setUp({ sentWith: 'mailAccount', ...mailAccount(), password: PASSWORD, ...from })
	await calls.savePeople({ kind: 'siteProblem', addresses: ['b@example.test', 'a@example.test'] })
	// A mail account sends to anyone: nothing asked of Cloudflare.
	assert.deepEqual(cloudflare.asked, [])
	await calls.changeWay({ sentWith: 'cloudflare' })
	assert.deepEqual(
		posted().map(({ body }) => body.email),
		['a@example.test', 'b@example.test'],
	)
	assert.deepEqual((await calls.get()).settings.mailAccount, mailAccount())
	await calls.changeWay({ sentWith: 'mailAccount', ...mailAccount(), password: null })
	assert.deepEqual(server.signedIn.at(-1), { username: 'shop', password: PASSWORD })
	assert.equal((await calls.get()).settings.sentWith, 'mailAccount')
})

test('choosing a mail account with none saved asks for its password', async () => {
	fakeCloudflare()
	const { calls, setUp } = site()
	await setUp()
	await assert.rejects(
		calls.changeWay({ sentWith: 'mailAccount', ...mailAccount(), password: null }),
		refusal('PRECONDITION_FAILED', "Type the mail account's password."),
	)
	assert.equal((await calls.get()).settings.sentWith, 'cloudflare')
})
