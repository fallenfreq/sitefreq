// From api/: pnpm test, which builds dist/ first. The site's email (T-342): the Email page's calls, and
// sending through a mail account, on a mail server here.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { getCACertificates, setDefaultCACertificates } from 'node:tls'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { emailMailAccount } from '../dist/schemas/email.js'
import { readTestAddresses } from './appRoutes.mjs'
import { makeCertificate, PASSWORD, SENDS_FROM, startMailServer } from './mailServer.mjs'

const env = { SESSION_SECRET: 'a secret of at least 32 characters' }
const typeAgain =
	"Type the password again: the saved one is for another server or user name, or can't be read any more."
const from = { fromName: 'My shop', fromAddress: SENDS_FROM }

let certificate
before(() => {
	certificate = makeCertificate()
})
after(() => certificate.remove())

const trusted = getCACertificates('default')
let server, warned
const realWarn = console.warn
beforeEach(async () => {
	setDefaultCACertificates([...trusted, certificate.authority])
	warned = []
	console.warn = (...words) => warned.push(words.join(' '))
	server = await startMailServer(certificate)
})
afterEach(async () => {
	console.warn = realWarn
	setDefaultCACertificates(trusted)
	await server.stop()
})

function site({ roles = ['admin'], email = 'admin@example.test' } = {}) {
	const db = drizzle(createMemoryD1())
	const calls = appRouter.createCaller({
		db,
		env,
		appAddresses: readTestAddresses,
		session: { checkedUser: async () => (roles ? { roles, email } : null) },
	}).adminEmail
	const mailAccount = { server: 'localhost', port: server.port, userName: 'shop' }
	const setUp = (change = {}) =>
		calls.setUp({
			sentWith: 'mailAccount',
			...mailAccount,
			password: PASSWORD,
			...from,
			...change,
		})
	return { db, calls, mailAccount, setUp }
}
const refusal = (code, message) => (error) => {
	assert.equal(error.code, code)
	if (message instanceof RegExp) assert.match(error.message, message)
	else assert.equal(error.message, message)
	return true
}

test('until it is set up, email is off, from the site by its title', async () => {
	const { calls, mailAccount } = site()
	assert.deepEqual(await calls.get(), {
		settings: null,
		ways: ['mailAccount'],
		startsFrom: 'My site',
		people: { siteProblem: [] },
	})
	await assert.rejects(calls.turn({ isOn: true }), refusal('NOT_FOUND', "Email isn't set up yet"))
	await assert.rejects(calls.saveFrom(from), refusal('NOT_FOUND', "Email isn't set up yet"))
	await assert.rejects(
		calls.changeWay({ sentWith: 'mailAccount', ...mailAccount, password: PASSWORD }),
		refusal('NOT_FOUND', "Email isn't set up yet"),
	)
	assert.equal(await calls.state(), null)
	await assert.rejects(calls.sendTest(), refusal('BAD_REQUEST', 'There was nobody to send it to'))
})

test("only an admin's calls are answered", async () => {
	await assert.rejects(site({ roles: null }).calls.get(), { code: 'UNAUTHORIZED' })
	await assert.rejects(site({ roles: ['member'] }).calls.get(), { code: 'FORBIDDEN' })
	await assert.rejects(site({ roles: ['member'] }).setUp(), { code: 'FORBIDDEN' })
	assert.deepEqual(server.signedIn, [])
})

test('setting it up signs in, turns it on and sends alerts to whoever did it', async () => {
	const { calls, mailAccount, setUp } = site()
	await setUp()
	assert.deepEqual(server.signedIn, [{ username: 'shop', password: PASSWORD }])
	assert.deepEqual(server.received, [])
	assert.deepEqual(await calls.get(), {
		settings: { isOn: true, sentWith: 'mailAccount', ...from, mailAccount },
		ways: ['mailAccount'],
		startsFrom: 'My site',
		people: { siteProblem: ['admin@example.test'] },
	})
})

test('the password is kept sealed, and no answer or log has it', async () => {
	const { db, calls, setUp } = site()
	await setUp()
	const kept = JSON.stringify(await db.select().from(emailMailAccount))
	assert.ok(!kept.includes(PASSWORD))
	assert.ok(!JSON.stringify(await calls.get()).includes(PASSWORD))
	await assert.rejects(setUp({ password: 'the wrong password' }))
	assert.ok(!warned.join().includes('the wrong password'))
})

test('a wrong password says so, and saves nothing', async () => {
	const { calls, setUp } = site()
	await assert.rejects(
		setUp({ password: 'wrong' }),
		refusal(
			'PRECONDITION_FAILED',
			// The server's own words, which can be what to do (Gmail's ask for a password for apps).
			'The mail account refused the user name or password: 535 Wrong password',
		),
	)
	assert.equal((await calls.get()).settings, null)
	assert.match(warned[0], /^Email refused: .*Invalid login/)
})

test("a server that isn't there says so", async () => {
	const { setUp } = site()
	const { port, stop } = await startMailServer(certificate)
	await stop()
	await assert.rejects(
		setUp({ port }),
		refusal(
			'PRECONDITION_FAILED',
			`Couldn't make a secure connection to localhost on port ${port}.`,
		),
	)
})

test('the password is never sent to a server whose certificate is wrong, or that has none', async () => {
	const { mailAccount, setUp } = site()
	setDefaultCACertificates(trusted)
	await assert.rejects(
		setUp(),
		refusal(
			'PRECONDITION_FAILED',
			`Couldn't make a secure connection to localhost on port ${mailAccount.port}.`,
		),
	)
	const open = await startMailServer(certificate, { disabledCommands: ['STARTTLS'] })
	await assert.rejects(setUp({ port: open.port }), {
		code: 'PRECONDITION_FAILED',
	})
	await open.stop()
	assert.deepEqual([...server.signedIn, ...open.signedIn], [])
})

test("a server that takes no sign-in, or turns us away, isn't saved as working", async () => {
	const { calls, setUp } = site()
	const open = await startMailServer(certificate, { disabledCommands: ['AUTH'] })
	await assert.rejects(setUp({ port: open.port }), { code: 'PRECONDITION_FAILED' })
	await open.stop()
	const away = await startMailServer(certificate, {
		onConnect: (_, answer) =>
			answer(Object.assign(new Error('Your address is blocked'), { responseCode: 554 })),
	})
	await assert.rejects(
		setUp({ port: away.port }),
		refusal(
			'PRECONDITION_FAILED',
			/^localhost on port \d+ refused: 554 .*Your address is blocked/,
		),
	)
	await away.stop()
	assert.equal((await calls.get()).settings, null)
})

test("a mail account is ready once saved, nobody waits, and changing From doesn't sign in", async () => {
	const { calls, setUp } = site()
	await setUp()
	assert.deepEqual(await calls.state(), { state: { ready: true }, waiting: null })
	const signIns = server.signedIn.length
	await calls.saveFrom({ ...from, fromName: 'Our shop' })
	assert.equal(server.signedIn.length, signIns)
	assert.equal((await calls.get()).settings.fromName, 'Our shop')
})

test('a test goes to everyone who gets alerts, from who it says', async () => {
	const { calls, setUp } = site()
	await setUp()
	await calls.savePeople({ kind: 'siteProblem', addresses: ['b@example.test', 'a@example.test'] })
	assert.deepEqual(await calls.sendTest(), { sentTo: ['a@example.test', 'b@example.test'] })
	assert.equal(server.received.length, 1)
	const [{ to, email }] = server.received
	assert.deepEqual(to, ['a@example.test', 'b@example.test'])
	assert.match(email, /^From: My shop <shop@example\.test>\r$/m)
	assert.match(email, /^Subject: Test email from My site\r$/m)
})

test("an address the account can't send from says so, in the server's words too", async () => {
	const { calls, setUp } = site()
	await setUp()
	await calls.saveFrom({ ...from, fromAddress: 'other@example.test' })
	await assert.rejects(
		calls.sendTest(),
		refusal(
			'PRECONDITION_FAILED',
			/^The mail account refused who it's from or to: .*Not an address/,
		),
	)
})

test('turned off, nothing is sent; turned on again, the account is still there', async () => {
	const { calls, setUp } = site()
	await setUp()
	await calls.turn({ isOn: false })
	await assert.rejects(calls.sendTest(), { code: 'BAD_REQUEST' })
	await calls.turn({ isOn: true })
	await calls.sendTest()
	assert.equal(server.received.length, 1)
})

test('the saved password is kept for the same server and user name only', async () => {
	const { calls, mailAccount, setUp } = site()
	await setUp()
	await calls.changeWay({ sentWith: 'mailAccount', ...mailAccount, password: null })
	const signIns = server.signedIn.length
	assert.equal(signIns, 2)
	for (const change of [{ server: 'mail.example.test' }, { userName: 'someone' }])
		await assert.rejects(
			calls.changeWay({ sentWith: 'mailAccount', ...mailAccount, ...change, password: null }),
			refusal('PRECONDITION_FAILED', typeAgain),
		)
	assert.equal(server.signedIn.length, signIns)
})

test('a password sealed with a secret the site no longer has says to type it again', async () => {
	const { calls, setUp } = site()
	await setUp()
	const secret = env.SESSION_SECRET
	env.SESSION_SECRET = 'another secret of 32 characters or more'
	try {
		await assert.rejects(calls.sendTest(), refusal('PRECONDITION_FAILED', typeAgain))
	} finally {
		env.SESSION_SECRET = secret
	}
})

test('what is typed is tidied, and refused when it could not be right', async () => {
	const { calls, mailAccount, setUp } = site()
	await setUp({
		server: ' LocalHost ',
		fromName: ' My shop ',
		fromAddress: ' shop@example.test ',
	})
	assert.deepEqual((await calls.get()).settings, {
		isOn: true,
		sentWith: 'mailAccount',
		...from,
		mailAccount,
	})
	for (const wrong of [
		{ server: 'https://mail.example.test' },
		{ port: 70000 },
		{ fromName: '' },
		{ fromAddress: 'nobody' },
	])
		await assert.rejects(setUp(wrong), { code: 'BAD_REQUEST' })
	await assert.rejects(calls.savePeople({ kind: 'siteProblem', addresses: [] }), {
		code: 'BAD_REQUEST',
	})
})
