// From api/: pnpm test, which builds dist/ first. What an address is to the server (T-303), from
// the app's routes as a site's build writes them.
import { SERVER_WORDS } from '@sitefreq/shared/appRoutes'
import { STYLESHEET_PATH } from '@sitefreq/shared/stylesheet'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addressTakenMessage } from '../dist/server/appAddresses.js'
import { testAddresses } from './appRoutes.mjs'

const addresses = testAddresses
const kind = (pathname) => addresses.resolve(pathname)

test('an address is what the app would show there, matched without a warning', (t) => {
	const warnings = []
	t.mock.method(console, 'warn', (...words) => warnings.push(words.join(' ')))
	assert.deepEqual(kind('/'), { kind: 'home' })
	assert.deepEqual(kind('/about'), { kind: 'page', slug: 'about' })
	assert.deepEqual(kind('/caf%C3%A9'), { kind: 'page', slug: 'café' })
	assert.deepEqual(kind('/home'), { kind: 'page', slug: 'home' })
	assert.deepEqual(kind('/c/work'), { kind: 'collection', slug: 'work' })
	// No address is kept for a page's address before T-303: /preview is free.
	assert.deepEqual(kind('/preview'), { kind: 'page', slug: 'preview' })
	// What no route matches has no page: the app's not-found route takes it.
	for (const pathname of ['/preview/about', '/a/b/c', '/admin/nope'])
		assert.deepEqual(kind(pathname), { kind: 'none' }, pathname)
	for (const pathname of ['/glossary', '/Glossary', '/admin/pages', '/docs/a/b', '/editor'])
		assert.deepEqual(kind(pathname), { kind: 'app', owner: 'platform' }, pathname)
	// A site's code page wins over a made page at its address, as in the app, and over the
	// not-found route written before it.
	for (const pathname of [
		'/contact',
		'/blog',
		'/blog/2',
		'/shopping',
		'/shop/a/b',
		'/Notes',
		'/demo/map',
	])
		assert.deepEqual(kind(pathname), { kind: 'app', owner: 'site' }, pathname)
	assert.deepEqual(kind('/notes'), { kind: 'page', slug: 'notes' })
	assert.deepEqual(warnings, [])
})

test("a slug's address is taken by the platform's first parts, the server's, a code page's", () => {
	const taken = (slug) => addresses.takenBy(slug)
	for (const slug of [
		'admin',
		'Glossary',
		'c',
		'docs',
		'editor',
		'trpc',
		'auth',
		'styles',
		'maintainer-docs',
		'index',
	])
		assert.equal(taken(slug)?.owner, 'platform', slug)
	assert.deepEqual(taken('GLOSSARY'), { address: '/glossary', owner: 'platform' })
	for (const slug of ['contact', 'blog', 'shopping'])
		assert.deepEqual(taken(slug), { address: `/${slug}`, owner: 'site' }, slug)
	for (const slug of ['about', 'home', 'notes', 'demo', 'administer', 'café', 'preview'])
		assert.equal(taken(slug), undefined, slug)
	assert.equal(
		addressTakenMessage(taken('contact')),
		"The address /contact is one of the site's own pages: choose another",
	)
	assert.equal(
		addressTakenMessage(taken('admin')),
		"The address /admin is the platform's: choose another",
	)
})

test("the stylesheet's address is under the server's word for it", () => {
	assert.ok(STYLESHEET_PATH.startsWith(`/${SERVER_WORDS.stylesheet}/`))
})
