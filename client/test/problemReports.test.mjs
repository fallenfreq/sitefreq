// From client/: pnpm test.
import { MAX_PROBLEM_REPORT_BYTES } from '@sitefreq/shared/problemReports'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fitted, problemSeen, sendReport } from '../src/problemReports/sendReport.ts'

// What a browser's problem report says of an error, and that it fits (T-301).

test("a stack keeps where it happened, without Chrome's repeat of what it says", () => {
	const chrome = new TypeError("Cannot read properties of undefined (reading 'title')")
	chrome.stack = `TypeError: ${chrome.message}\n    at drawCard (https://example.com/a.js:1:2)`
	assert.deepEqual(problemSeen(chrome), {
		message: chrome.message,
		stack: '    at drawCard (https://example.com/a.js:1:2)',
	})
	// Firefox's and Safari's start with the first place.
	const firefox = new TypeError('x is undefined')
	firefox.stack = 'drawCard@https://example.com/a.js:1:2\n'
	assert.equal(problemSeen(firefox).stack, firefox.stack)
	assert.deepEqual(problemSeen('thrown text'), { message: 'thrown text', stack: '' })
	const caused = new Error('[tiptap error]: Invalid JSON content', {
		cause: new RangeError('Unknown node type: noSuchBlock'),
	})
	assert.equal(problemSeen(caused).message, `${caused.message}: Unknown node type: noSuchBlock`)
})

test('a report too large is cut to fit, its longest field first', () => {
	const report = {
		problem: "A page couldn't be drawn",
		message: 'ü'.repeat(3000),
		stack: 'at x\n'.repeat(2000),
		address: 'https://example.com/admin',
		buildStamp: '1797689406521',
	}
	const body = fitted(report)
	assert.ok(new TextEncoder().encode(body).length <= MAX_PROBLEM_REPORT_BYTES)
	const sent = JSON.parse(body)
	assert.equal(sent.problem, report.problem)
	assert.equal(sent.address, report.address)
	assert.ok(report.stack.startsWith(sent.stack) && report.message.startsWith(sent.message))
	const small = { ...report, message: 'short', stack: 'at x' }
	assert.equal(fitted(small), JSON.stringify(small))
})

test('each problem is sent once a page load, and at most 10 are', () => {
	const posted = []
	globalThis.fetch = async (address, options) => (posted.push([address, options]), new Response())
	globalThis.location = { href: 'https://example.com/admin' }
	globalThis.document = { querySelector: () => ({ content: 'a-build' }) }
	const seen = { message: 'x is undefined', stack: 'at a (a.js:1:2)' }
	sendReport("A page wasn't drawn", seen)
	sendReport("A page wasn't drawn", seen)
	assert.equal(posted.length, 1)
	const [address, { method, keepalive, body }] = posted[0]
	assert.deepEqual([address, method, keepalive], ['/problem-reports', 'POST', true])
	assert.deepEqual(JSON.parse(body), {
		problem: "A page wasn't drawn",
		...seen,
		address: 'https://example.com/admin',
		buildStamp: 'a-build',
	})
	for (let n = 0; n < 20; n++) sendReport('Another', { message: `${n}`, stack: '' })
	assert.equal(posted.length, 10)
})
