// From api/: pnpm test, which builds dist/ first.
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { takeReport } from '../dist/server/problemReports.js'

// A browser's problem report (T-301): logged once, with the account from the sign-in; anything
// else refused with nothing logged.

const ORIGIN = 'https://example.com'
const report = {
	problem: "A page couldn't be drawn",
	message: "Cannot read properties of undefined (reading 'title')",
	stack: 'at drawCard (https://example.com/assets/realm.js:1:2345)',
	address: 'https://example.com/admin/pages',
	buildStamp: '1797689406521',
}

let logged
const original = console.error
beforeEach(() => {
	logged = []
	console.error = (...line) => logged.push(line)
})
afterEach(() => {
	console.error = original
})

// Within its limit until told otherwise; `counted` holds the visitors it was asked about.
function limiter(allowed = true) {
	const counted = []
	const allowsOneMore = async (visitor) => (counted.push(visitor), allowed)
	return { counted, allowsOneMore }
}

const signedIn = { user: async () => ({ subject: '2938475610', email: 'a@example.com' }) }
const signedOut = { user: async () => null }

function send(body, { headers = {}, method = 'POST' } = {}) {
	const text = typeof body === 'string' ? body : JSON.stringify(body)
	const all = new Headers({
		'Content-Type': 'application/json',
		'Content-Length': String(new TextEncoder().encode(text).length),
		'Sec-Fetch-Site': 'same-origin',
		'User-Agent': 'Test browser',
	})
	// A header given as null isn't sent.
	for (const [name, value] of Object.entries(headers)) {
		if (value === null) all.delete(name)
		else all.set(name, value)
	}
	return new Request(`${ORIGIN}/problem-reports`, {
		method,
		body: method === 'POST' ? text : undefined,
		headers: all,
	})
}

const take = (request, { session = signedIn, limits = limiter(), visitor = '203.0.113.7' } = {}) =>
	takeReport(request, {
		allowsOneMore: limits.allowsOneMore,
		visitor,
		origins: [ORIGIN],
		session,
	})

test('a report is logged once, with the account from the sign-in and not the report', async () => {
	const limits = limiter()
	const answer = await take(send({ ...report, account: 'someone else' }), { limits })
	assert.equal(answer.status, 400, 'a field a report has not is refused')
	assert.equal(logged.length, 0)

	const taken = await take(send(report), { limits })
	assert.equal(taken.status, 204)
	assert.equal(logged.length, 1)
	const [words, line] = logged[0]
	assert.equal(words, 'A browser met a problem:')
	assert.deepEqual(
		{ ...line, sitefreqVersion: typeof line.sitefreqVersion },
		{
			...report,
			browser: 'Test browser',
			sitefreqVersion: 'string',
			account: '2938475610',
			// So its entry says where it came from (T-332).
			from: 'browser',
		},
	)
	assert.deepEqual(limits.counted, ['203.0.113.7', '203.0.113.7'], 'counted by the address')
})

test('signed out, a report has no account', async () => {
	await take(send(report), { session: signedOut })
	assert.equal(logged[0][1].account, null)
})

test('what is refused logs nothing', async () => {
	const big = { ...report, stack: 'x'.repeat(8_000) }
	const refused = [
		[send(report, { method: 'GET' }), 405],
		[send(report, { headers: { 'Sec-Fetch-Site': 'cross-site' } }), 403],
		[send(report, { headers: { 'Content-Type': 'text/plain' } }), 415],
		[send(big), 413],
		[send(report, { headers: { 'Content-Length': null } }), 413],
		[send({ ...report, stack: 7 }), 400],
		[send('not JSON'), 400],
	]
	for (const [request, status] of refused) {
		const answer = await take(request)
		assert.equal(answer.status, status, `${request.method} answered ${answer.status}`)
	}
	assert.equal((await take(send(report), { visitor: null })).status, 400, 'no visitor')
	assert.equal((await take(send(report), { limits: limiter(false) })).status, 429)
	const without = await takeReport(send(report), {
		allowsOneMore: undefined,
		visitor: '203.0.113.7',
		origins: [ORIGIN],
		session: signedIn,
	})
	assert.equal(without.status, 404, 'a site without the setting takes none')
	assert.equal(logged.length, 0)
})
