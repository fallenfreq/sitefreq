import { expect, test, type Page } from '@playwright/test'

// What Somefreq adds to the platform: its menu, its brand, its keys and its addresses.

/** Signed in, with no role (an admin's reads would reach the server, which knows no one), whatever
 * the server says. */
const signedIn = (page: Page) =>
	page.route('**/trpc/**', async (route) => {
		const calls = new URL(route.request().url()).pathname.replace('/trpc/', '').split(',')
		if (!calls.includes('session.get')) return route.fallback()
		const answers: unknown[] = calls.length === 1 ? [] : await (await route.fetch()).json()
		answers[calls.indexOf('session.get')] = {
			result: {
				data: { json: { name: 'Ada', email: 'ada@example.test', roles: [] } },
			},
		}
		return route.fulfill({ json: answers })
	})

const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' })

test("the menu's links and groups, with the map only when signed in", async ({ page }) => {
	for (const signIn of [false, true]) {
		if (signIn) await signedIn(page)
		await page.goto('/')
		await expect(nav(page).getByRole('link', { name: 'Contact', exact: true })).toBeVisible()
		await nav(page).getByRole('button', { name: 'Portfolio' }).click()
		await expect(nav(page).getByRole('link', { name: 'Branding' })).toBeVisible()
		await expect(nav(page).getByRole('link', { name: 'Software Development' })).toBeVisible()
		await nav(page).getByRole('button', { name: 'Demo' }).click()
		await expect(nav(page).getByRole('link', { name: 'Editor' })).toBeVisible()
		await expect(nav(page).getByRole('link', { name: 'Map' })).toHaveCount(signIn ? 1 : 0)
	}
})

test('on a phone, the menu is behind the Menu button', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto('/')
	const contact = nav(page).getByRole('link', { name: /Contact$/ })
	await expect(contact).toBeHidden()
	await nav(page).getByRole('button', { name: 'Menu' }).click()
	await expect(contact).toBeVisible()
	await nav(page).getByRole('group').filter({ hasText: 'Portfolio' }).locator('summary').click()
	await expect(nav(page).getByRole('link', { name: 'Software Development' })).toBeVisible()
})

test('the moth logo goes home', async ({ page }) => {
	await page.goto('/contact')
	await page.getByRole('link', { name: 'somefreq home' }).click()
	await expect(page).toHaveURL(/\/$/)
})

// The pink mode key is registered once, by Somefreq's start; the nav's and the footer's dark mode
// switches add nothing to the log.
test('opening a page logs nothing, and the pink mode key works', async ({ page }) => {
	const logged: string[] = []
	page.on('console', (message) => {
		if (message.location().url.includes('/assets/'))
			logged.push(`${message.type()}: ${message.text()}`)
	})
	page.on('pageerror', (error) => logged.push(`error: ${error.message}`))
	await page.goto('/contact')
	await expect(page.locator('main h1')).toHaveText('Contact')
	await expect(page.getByRole('switch', { name: 'Dark mode' })).toHaveCount(2)
	expect(logged).toEqual([])

	const html = page.locator('html')
	await page.keyboard.press('Control+Shift+K')
	await expect(html).toHaveClass(/(^|\s)theme-pink(\s|$)/)
	await page.keyboard.press('Control+Shift+K')
	await expect(html).not.toHaveClass(/(^|\s)theme-pink(\s|$)/)
})

test("Somefreq's addresses", async ({ page }) => {
	await page.goto('/contact')
	await expect(page.locator('main h1')).toHaveText('Contact')
	// Earlier portfolio addresses go to the collections that hold that work.
	await page.goto('/portfolio/branding')
	await expect(page).toHaveURL(/\/c\/branding$/)
	await page.goto('/portfolio/web-design')
	await expect(page).toHaveURL(/\/c\/software-development$/)
	await page.goto('/demo/editor')
	await expect(page).toHaveURL(/\/editor\?seed=true$/)
	await expect(page.locator('.tiptap')).toBeVisible()
	// The map needs sign-in: signed out, it's off to sign in, coming back to the map.
	const toSignIn = page.waitForRequest((request) => request.url().includes('/auth/login'))
	await page.goto('/demo/map')
	expect(new URL((await toSignIn).url()).searchParams.get('returnTo')).toBe('/demo/map')
})

// Somefreq's Worker has a route (somefreq.com), and wrangler dev would give the server the route's
// address in place of the one the browser used (T-205): the provider then refuses the way back.
test('signing in comes back to the address the page used', async ({ page, baseURL }) => {
	const toProvider = await page.request.get('/auth/login?returnTo=/', { maxRedirects: 0 })
	expect(toProvider.status()).toBe(302)
	const provider = new URL(toProvider.headers()['location'] ?? '')
	expect(provider.searchParams.get('redirect_uri')).toBe(`${baseURL}/auth/callback`)
})
