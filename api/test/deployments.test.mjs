// From api/: pnpm test, which builds dist/ first. Failed deployments in the site's logs (T-341):
// Cloudflare's build events, and the platform's reading of the entry they log.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { getCACertificates, setDefaultCACertificates } from 'node:tls'
import { takeDeploymentEvents } from '../dist/deployments/index.js'
import { savePeople, turnOnWith } from '../dist/email/index.js'
import { logRow } from '../dist/logs/rows.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { makeCertificate, PASSWORD, SENDS_FROM, startMailServer } from './mailServer.mjs'

// A build's event as Somefreq's queue had it (2026-12-31), its type made a failure's.
const failedBuild = ({
	branch = 'main',
	commitMessage = 'chore(deps): update sitefreq to v0.8.7',
} = {}) => ({
	type: 'cf.workersBuilds.worker.build.failed',
	source: { workerName: 'somefreq', type: 'workersBuilds.worker' },
	metadata: {
		accountId: '93a179eec1778c4efb678eab9a551bc3',
		eventSubscriptionId: '5dd08f358851400eae81b8043e2f876a',
		eventSchemaVersion: 1,
		eventTimestamp: '2026-12-31T17:55:42.525Z',
	},
	payload: {
		buildUuid: 'a39ada72-4dcc-4d8e-891a-92be1ddc1711',
		status: 'stopped',
		buildOutcome: 'fail',
		createdAt: '2026-12-31T17:54:04.245Z',
		stoppedAt: '2026-12-31T17:55:42.004Z',
		buildTriggerMetadata: {
			buildTriggerSource: 'push_event',
			branch,
			commitHash: '609b9147ae98d557cf605fed8d57fccd221e9c30',
			commitMessage,
			author: '',
			buildCommand: 'pnpm build',
			deployCommand: 'pnpm cloudflare:deploy',
			rootDirectory: '/',
			repoName: 'somefreq',
			providerAccountName: 'fallenfreq',
			providerType: 'github',
		},
	},
})
const LOG =
	'https://dash.cloudflare.com/93a179eec1778c4efb678eab9a551bc3/workers/services/view/somefreq/production/builds/a39ada72-4dcc-4d8e-891a-92be1ddc1711'

let logged
const original = { error: console.error, warn: console.warn }
beforeEach(() => {
	logged = []
	console.error = (...line) => logged.push(['error', ...line])
	console.warn = (...line) => logged.push(['warn', ...line])
})
afterEach(() => Object.assign(console, original))

const env = { SESSION_SECRET: 'a secret of at least 32 characters' }
let db
beforeEach(() => {
	db = drizzle(createMemoryD1())
})
const take = (...bodies) =>
	takeDeploymentEvents(
		db,
		env,
		bodies.map((body) => ({ body })),
	)

test("a failed build of main is a failed deployment to live, its log at the build's page", async () => {
	await take(failedBuild())
	assert.deepEqual(logged, [
		[
			'error',
			'A deployment to live failed: chore(deps): update sitefreq to v0.8.7 (main, 609b914)',
			{
				to: 'live',
				branch: 'main',
				commit: '609b9147ae98d557cf605fed8d57fccd221e9c30',
				logAddress: LOG,
				from: 'deployment',
			},
		],
	])
})

test("Renovate's branch is staging; a message's first line only; an empty one is left out", async () => {
	await take(
		failedBuild({ branch: 'renovate/sitefreq', commitMessage: 'fix: one\n\nmore lines' }),
		failedBuild({ commitMessage: '' }),
	)
	assert.deepEqual(
		logged.map(([, text]) => text),
		[
			'A deployment to staging failed: fix: one (renovate/sitefreq, 609b914)',
			'A deployment to live failed (main, 609b914)',
		],
	)
})

test("any other branch's build is a preview's", async () => {
	await take(failedBuild({ branch: 'my-work' }))
	assert.equal(
		logged[0][1],
		'A deployment to a preview failed: chore(deps): update sitefreq to v0.8.7 (my-work, 609b914)',
	)
	assert.equal(logged[0][2].to, 'preview')
})

test("a message that can't be read is one warning naming its type, and the rest are still read", async () => {
	await take({ type: 'cf.workersBuilds.worker.build.started' }, 'not an event', failedBuild())
	assert.deepEqual(logged.slice(0, 2), [
		[
			'warn',
			"A message about the site's deployments couldn't be read:",
			{ type: 'cf.workersBuilds.worker.build.started' },
		],
		['warn', "A message about the site's deployments couldn't be read:", { type: null }],
	])
	assert.equal(logged[2][0], 'error')
})

test("the entry it logs is the Logs page's deployment row, at the build's log", async () => {
	await take(failedBuild())
	const [[, message, details]] = logged
	assert.deepEqual(logRow({ time: 1, level: 'error', message, details, requestAddress: null }), {
		time: 1,
		level: 'error',
		from: 'deployment',
		message,
		address: LOG,
	})
})

test('a failure of the live site or staging is emailed to whoever gets alerts, a preview is not', async () => {
	const certificate = makeCertificate()
	const trusted = getCACertificates('default')
	setDefaultCACertificates([...trusted, certificate.authority])
	const server = await startMailServer(certificate)
	try {
		await turnOnWith(
			db,
			env,
			{
				sentWith: 'mailAccount',
				account: {
					server: 'localhost',
					port: server.port,
					userName: 'shop',
					password: PASSWORD,
				},
			},
			{ fromName: 'My shop', fromAddress: SENDS_FROM },
		)
		await savePeople(db, 'siteProblem', ['admin@example.test'])
		await take(failedBuild({ branch: 'my-work' }), failedBuild())
		assert.equal(server.received.length, 1)
		const [{ to, email }] = server.received
		assert.deepEqual(to, ['admin@example.test'])
		assert.match(email, /^Subject: My site: a deployment to live failed\r$/m)
		assert.ok(email.replaceAll('=\r\n', '').includes(LOG))
	} finally {
		setDefaultCACertificates(trusted)
		await server.stop()
		certificate.remove()
	}
	// With the mail server gone, it's still in the logs, with why it wasn't emailed.
	logged = []
	await take(failedBuild())
	assert.deepEqual(
		logged.map(([, text]) => text),
		[
			'A deployment to live failed: chore(deps): update sitefreq to v0.8.7 (main, 609b914)',
			"A failed deployment couldn't be emailed:",
		],
	)
})
