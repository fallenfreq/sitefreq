// From api/: pnpm test, which builds dist/ first. What sitefreq-deploy reads from Cloudflare's
// answers (src/node/deploy/cloudflare.ts), as Cloudflare gave them on the owner's account
// (2027-01-01, T-349).
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
	cloudflareHost,
	hasFailedBuildSubscription,
	hasSecretIn,
	siteAddresses,
} from '../dist/node/deploy/cloudflare.js'
import { wranglerReadingInput } from '../dist/node/wrangler.js'

const domain = (hostname, zone_name, enabled = true) => ({ hostname, zone_name, enabled })
const WORKERS_DEV = 'https://my-site.someone.workers.dev'

test("the site's own address is a whole zone's domain, then the rest alphabetically, then workers.dev", () => {
	assert.deepEqual(
		siteAddresses(
			[
				domain('www.example.com', 'example.com'),
				domain('blog.example.com', 'example.com'),
				domain('example.com', 'example.com'),
				domain('example.org', 'example.org'),
			],
			WORKERS_DEV,
		),
		[
			'https://example.com',
			'https://example.org',
			'https://blog.example.com',
			'https://www.example.com',
			WORKERS_DEV,
		],
	)
})

test('a new site, with no domain yet, is at its workers.dev address', () => {
	assert.deepEqual(siteAddresses([], WORKERS_DEV), [WORKERS_DEV])
})

test('with workers.dev off, only its domains; a domain turned off is left out', () => {
	assert.deepEqual(
		siteAddresses([
			domain('example.com', 'example.com'),
			domain('old.example.com', 'example.com', false),
		]),
		['https://example.com'],
	)
})

const answer = (status, body) => ({ status, body })
const secrets = (...names) =>
	answer(200, {
		success: true,
		errors: [],
		messages: [],
		result: names.map((name) => ({ name, type: 'secret_text' })),
	})

test('a site that has its session secret keeps it', () => {
	assert.equal(
		hasSecretIn('SESSION_SECRET', secrets('OIDC_CLIENT_SECRET', 'SESSION_SECRET')),
		true,
	)
})

test('a session secret is made for a Worker without one, or not made yet', () => {
	assert.equal(hasSecretIn('SESSION_SECRET', secrets('OIDC_CLIENT_SECRET')), false)
	const notMade = answer(404, {
		success: false,
		errors: [{ code: 10007, message: 'This Worker does not exist on your account.' }],
		messages: [],
		result: null,
	})
	assert.equal(hasSecretIn('SESSION_SECRET', notMade), false)
})

test('any other answer stops the deploy rather than make a secret over one there may be', () => {
	const refused = (status, code) =>
		answer(status, {
			success: false,
			errors: [{ code, message: 'no' }],
			messages: [],
			result: null,
		})
	for (const other of [
		refused(500, 10013),
		refused(403, 10000),
		refused(404, 7003),
		answer(502, null),
		answer(200, { success: true, errors: null, result: null }),
	])
		assert.throws(
			() => hasSecretIn('SESSION_SECRET', other),
			/didn't say whether the site has its SESSION_SECRET/,
		)
})

// Somefreq's queue's subscriptions, as `wrangler queues subscription list --json` printed them.
const somefreqs = [
	{
		name: 'somefreq-failed-deployments',
		source: { name: 'Workers Builds', type: 'workersBuilds.worker', worker_name: 'somefreq' },
		events: ['build.failed'],
		enabled: true,
	},
]

test("the Worker's failed-build subscription is found, and not another Worker's or event's", () => {
	assert.equal(hasFailedBuildSubscription(somefreqs, 'somefreq'), true)
	assert.equal(hasFailedBuildSubscription(somefreqs, 'another-site'), false)
	assert.equal(
		hasFailedBuildSubscription([{ ...somefreqs[0], events: ['build.succeeded'] }], 'somefreq'),
		false,
	)
	assert.equal(hasFailedBuildSubscription([], 'somefreq'), false)
})

test("the Worker is the one Cloudflare's build names, as Wrangler deploys to it, and the site's own settings are kept", (t) => {
	const folder = mkdtempSync(join(tmpdir(), 'sitefreq-deploy-'))
	const before = process.cwd()
	t.after(() => {
		process.chdir(before)
		delete process.env.WRANGLER_CI_OVERRIDE_NAME
		rmSync(folder, { recursive: true })
	})
	writeFileSync(
		join(folder, 'wrangler.toml'),
		'name = "in-the-config"\nmain = "server.js"\n[vars]\nAPP_ORIGINS = "https://example.com"\n',
	)
	process.chdir(folder)
	process.env.WRANGLER_CI_OVERRIDE_NAME = 'renamed-in-the-form'
	const host = cloudflareHost()
	assert.deepEqual(host.hostSettings, { CLOUDFLARE_WORKER_NAME: 'renamed-in-the-form' })
	assert.deepEqual([...host.namedSettings], ['APP_ORIGINS'])
})

// A new site's session secret reaches Wrangler on its stdin, which it opens as the file /dev/stdin.
// On Linux, as in Cloudflare's build, Node's own pipe to a child can't be opened so (T-348's trial).
test('what Wrangler is given on its stdin, it reads as the file /dev/stdin', (t) => {
	const folder = mkdtempSync(join(tmpdir(), 'sitefreq-stdin-'))
	const path = process.env.PATH
	t.after(() => {
		process.env.PATH = path
		rmSync(folder, { recursive: true })
	})
	const read = join(folder, 'read')
	// A stand-in for Wrangler that keeps what it read from /dev/stdin.
	writeFileSync(
		join(folder, 'wrangler'),
		`#!/usr/bin/env node\nrequire('node:fs').writeFileSync(${JSON.stringify(read)}, require('node:fs').readFileSync('/dev/stdin'))\n`,
		{ mode: 0o755 },
	)
	process.env.PATH = `${folder}:${path}`
	wranglerReadingInput(['deploy', '--secrets-file', '/dev/stdin'], '{"SESSION_SECRET":"s"}')
	assert.equal(readFileSync(read, 'utf8'), '{"SESSION_SECRET":"s"}')
})
