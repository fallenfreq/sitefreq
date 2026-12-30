// From client/: pnpm test. The app's routes as the server reads them (T-303).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appRoutesFile } from '../src/router/appRoutesFile.ts'

const written = (routes) => JSON.parse(appRoutesFile({ routes })).routes

test("the platform's routes, then the site's, each as written and whose it is", () => {
	const routes = written([
		{ path: '/contact', component: {} },
		{ path: '/shop', end: false, component: {} },
		{ path: '/Notes/today', sensitive: true, strict: true, redirect: '/' },
	])
	const site = routes.filter(({ owner }) => owner === 'site')
	assert.deepEqual(site, [
		{ path: '/contact', owner: 'site' },
		{ path: '/shop', owner: 'site', end: false },
		{ path: '/Notes/today', owner: 'site', sensitive: true, strict: true },
	])
	assert.deepEqual(routes.slice(-3), site)
	const page = routes.find(({ path }) => path === '/:slug+')
	assert.equal(page?.owner, 'platform')
	// A nested route keeps its place, its address as written.
	const admin = routes.find(({ path }) => path === '/admin')
	assert.ok(admin?.children?.some(({ path }) => path === 'pages'))
})

test("the platform's first parts, as the app reads them, are written with them", () => {
	const { platformParts } = JSON.parse(appRoutesFile({ routes: [] }))
	for (const part of ['', 'admin', 'c', 'docs', 'editor', 'glossary'])
		assert.ok(platformParts.includes(part), part)
	// A made page's route and the not-found route have no first part of the platform's.
	assert.ok(!platformParts.some((part) => part.startsWith(':')))
})

test("a site's routes the platform refuses stop the file being written", () => {
	assert.throws(() => written([{ path: '/c/news', component: {} }]), /starts with \/c/)
})
