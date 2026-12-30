// From client/: pnpm test.
import { NOT_FOUND_PATH } from '@sitefreq/shared/appRoutes'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { joinRoutes, platformRoutes } from '../src/router/routes.ts'

// A site's own routes, as a site would write them.
const basket = { path: '/shop/basket', name: 'basket', component: {} }
const post = { path: '/blog/:slug', name: 'post', component: {} }
const oldAddress = { path: '/portfolio/branding', redirect: '/c/branding' }

test("with no site routes, the list is the platform's", () => {
	assert.deepEqual(joinRoutes(), platformRoutes)
})

test("a site's routes come after the platform's, in the site's order", () => {
	assert.deepEqual(joinRoutes([basket, post, oldAddress]), [
		...platformRoutes,
		basket,
		post,
		oldAddress,
	])
})

test("a route starting with a platform route's first part is refused, naming both", () => {
	assert.throws(
		() => joinRoutes([{ path: '/c/news', component: {} }]),
		/The site's route \/c\/news starts with \/c, which the platform's \/c\/:collectionSlug uses/,
	)
	assert.throws(
		() => joinRoutes([{ path: '/account', component: {} }]),
		/\/account starts with \/account, which the platform's \/account uses/,
	)
})

test("a route under a platform page's address names the platform's top-level route", () => {
	assert.throws(
		() => joinRoutes([{ path: '/admin/x', component: {} }]),
		/\/admin\/x starts with \/admin, which the platform's \/admin uses/,
	)
	assert.throws(
		() => joinRoutes([{ path: '/editor/x/y', component: {} }]),
		/starts with \/editor, which the platform's \/editor uses/,
	)
})

test('capitals in a first part and a closing slash make no difference', () => {
	assert.throws(() => joinRoutes([{ path: '/Docs/faq', component: {} }]), /starts with \/docs/)
	assert.throws(
		() => joinRoutes([basket, { path: '/shop/basket/', component: {} }]),
		/The site's routes \/shop\/basket and \/shop\/basket\/ are the same address/,
	)
})

test('an empty part (//) is refused, saying the right form', () => {
	assert.throws(
		() => joinRoutes([{ path: '//c/news', component: {} }]),
		/The site's route \/\/c\/news has an empty part \(\/\/\): write it with single slashes/,
	)
	assert.throws(() => joinRoutes([{ path: '/news//today', component: {} }]), /an empty part/)
})

test("the platform's home page is refused", () => {
	assert.throws(
		() => joinRoutes([{ path: '/', component: {} }]),
		/The site's route \/ is the platform's home page/,
	)
})

test('a route starting with a placeholder is refused', () => {
	assert.throws(
		() => joinRoutes([{ path: '/:page', component: {} }]),
		/The site's route \/:page must start with a fixed word/,
	)
	assert.throws(() => joinRoutes([{ path: '/:all(.*)*', component: {} }]), /a fixed word/)
})

test('a name used twice is refused, naming both', () => {
	assert.throws(
		() => joinRoutes([{ path: '/old/page', name: 'admin', component: {} }]),
		/The site's route \/old\/page is named "admin", as the platform's \/admin is/,
	)
	// A platform route inside another counts, named by its full address.
	assert.throws(
		() => joinRoutes([{ path: '/old/page', name: 'admin-pages', component: {} }]),
		/The site's route \/old\/page is named "admin-pages", as the platform's \/admin\/pages is/,
	)
	assert.throws(
		() => joinRoutes([basket, { path: '/shop/cart', name: 'basket', component: {} }]),
		/\/shop\/cart is named "basket", as the site's \/shop\/basket is/,
	)
})

test('an address used twice by the site is refused, as Vue Router reads it', () => {
	assert.throws(() => joinRoutes([basket, { ...basket, name: 'other' }]), /the same address/)
	// Placeholders named differently match the same addresses.
	assert.throws(
		() => joinRoutes([post, { path: '/blog/:id', component: {} }]),
		/\/blog\/:slug and \/blog\/:id are the same address/,
	)
	// Where Vue Router tells them apart, so does the check.
	const sensitive = { path: '/notes/Today', sensitive: true, component: {} }
	assert.doesNotThrow(() => joinRoutes([{ ...sensitive, path: '/notes/today' }, sensitive]))
})

test("a route may have an address of one segment, which a made page's route ranks below", () => {
	assert.doesNotThrow(() => joinRoutes([{ path: '/contact', component: {} }]))
	assert.doesNotThrow(() => joinRoutes([{ path: '/blog/:page?', component: {} }]))
})

test("a route under one of the server's own first segments is refused", () => {
	assert.throws(
		() => joinRoutes([{ path: '/auth/help', component: {} }]),
		/The site's route \/auth\/help starts with \/auth, which the platform's server answers/,
	)
	assert.throws(() => joinRoutes([{ path: '/Trpc/x', component: {} }]), /starts with \/trpc/)
})

test("a made page's address and the not-found route are the platform's routes with no first word of their own", () => {
	const routes = joinRoutes()
	assert.equal(routes.find(({ name }) => name === 'page')?.path, '/:slug+')
	assert.equal(routes.find(({ name }) => name === 'not-found')?.path, NOT_FOUND_PATH)
})
