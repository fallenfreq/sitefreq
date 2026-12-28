import { expect, test, type Locator, type Page } from '@playwright/test'

// What Somefreq adds to the platform: its menu, its brand, its keys and its addresses.

/** A call's answer as tRPC writes it: its data. */
const answer = (data: unknown) => ({ result: { data: { json: data } } })

/** Signed in, with no role (an admin's reads would reach the server, which knows no one), whatever
 * the server says; and these calls (by name) answered as given. */
const signedIn = (page: Page, answers: Record<string, unknown> = {}) =>
	page.route('**/trpc/**', async (route) => {
		const given: Record<string, unknown> = {
			'session.get': answer({ name: 'Ada', email: 'ada@example.test', roles: [] }),
			...answers,
		}
		const calls = new URL(route.request().url()).pathname.replace('/trpc/', '').split(',')
		if (!calls.some((call) => call in given)) return route.fallback()
		const replies: unknown[] = calls.every((call) => call in given)
			? []
			: await (await route.fetch()).json()
		calls.forEach((call, at) => {
			if (call in given) replies[at] = given[call]
		})
		return route.fulfill({ json: replies })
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
	const contact = nav(page).getByRole('link', { name: 'Contact', exact: true })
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

test('opening a page logs nothing', async ({ page }) => {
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
})

test('the hidden key turns Lilac on and off, where the site has it on', async ({ page }) => {
	const html = page.locator('html')
	const switches = page.getByRole('switch', { name: 'Dark mode' })
	await page.goto('/contact')
	await expect(switches).toHaveCount(2)
	await page.keyboard.press('Control+Shift+K')
	await expect(html).not.toHaveClass(/theme-lilac/)
	await expect(switches).toHaveCount(2)

	await page.route('**/styles/sf-system*', async (route) => {
		const answer = await route.fetch()
		const css = (await answer.text()).replace(/--sitefreq-themes-on: [^;]*/, '$& theme-lilac')
		// Not cached, as the site's own is asked for again below.
		const headers = { ...answer.headers(), 'cache-control': 'no-store' }
		return route.fulfill({ response: answer, headers, body: css })
	})
	await page.reload()
	await switches.first().click()
	await expect(html).toHaveClass('theme-dark')
	await page.keyboard.press('Control+Shift+K')
	await expect(html).toHaveClass('theme-lilac')
	await page.reload()
	await expect(switches).toHaveCount(2)
	await expect(html).toHaveClass('theme-lilac')
	// From dark, it shows Lilac again rather than taking it off unseen.
	await switches.first().click()
	await expect(html).toHaveClass('theme-dark')
	await page.keyboard.press('Control+Shift+K')
	await expect(html).toHaveClass('theme-lilac')
	await page.keyboard.press('Control+Shift+K')
	await expect(html).not.toHaveClass(/theme-/)

	// Picked as their own dark theme before: it's the light one then, never both.
	await page.evaluate(() =>
		localStorage.setItem('darkMode', '{"ownDark":"theme-lilac","isDark":true}'),
	)
	await page.reload()
	await expect(html).toHaveClass('theme-lilac')
	await expect(switches.first()).toBeChecked()
	await page.keyboard.press('Control+Shift+K')
	await expect(switches.first()).not.toBeChecked()
	await expect(html).toHaveClass('theme-lilac')
	await page.keyboard.press('Control+Shift+K')
	await expect(html).not.toHaveClass(/theme-/)

	// Remembered, and since turned off on the site.
	await page.keyboard.press('Control+Shift+K')
	await expect(html).toHaveClass('theme-lilac')
	await page.unroute('**/styles/sf-system*')
	await page.reload()
	await expect(switches).toHaveCount(2)
	await expect(html).not.toHaveClass(/theme-/)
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

// The map, with no call to Google: Google Maps is faked or its address refused. When the map can't
// show, for any reason, it says why, the same way, and nothing else goes wrong.
test.describe("the map says when it can't show", () => {
	const mapAnswers = {
		'somefreq.keys.googleMapsApiKey': answer('test-key'),
		'somefreq.mapMarker.select': answer([]),
	}
	const alert = (page: Page, text: string) => page.getByRole('alert').filter({ hasText: text })
	const placeSearch = (page: Page) => page.getByRole('searchbox', { name: 'Go to a place' })

	// Google Maps as it acts when it refuses the key: the map draws, its other libraries never
	// arrive, and it calls gm_authFailure (which the test does, once the map's controls are on it).
	// Given before the page starts, so the loader uses it and asks Google for nothing (as it does
	// when google.maps.importLibrary is already there); only what the page reads.
	const refusingGoogle = `
		class Map {
			constructor(box) {
				this.controls = { TOP_LEFT: { push: (control) => box.append(control) } }
			}
			getCenter() {}
			getZoom() {}
		}
		const libraries = { maps: { Map }, core: { ColorScheme: {} } }
		window.google = {
			maps: {
				ControlPosition: { TOP_LEFT: 'TOP_LEFT' },
				MapTypeControlStyle: {},
				importLibrary: (name) => (name in libraries ? Promise.resolve(libraries[name]) : new Promise(() => {})),
			},
		}
	`

	test('when Google refuses its key, then on a later visit', async ({ page }) => {
		await signedIn(page, mapAnswers)
		await page.addInitScript(refusingGoogle)
		let googleAsked = false
		await page.route('https://maps.googleapis.com/**', (route) => {
			googleAsked = true
			return route.abort()
		})
		await page.goto('/demo/map')
		await expect(placeSearch(page)).toBeVisible()
		await page.evaluate('gm_authFailure()')
		await expect(
			alert(page, "The map isn't set up: Google Maps refused its key."),
		).toBeVisible()
		await expect(placeSearch(page)).toHaveCount(0)

		// Google says so once a page: the map remembers, and says so again (counted on the toast).
		await nav(page).getByRole('link', { name: 'Contact', exact: true }).click()
		await nav(page).getByRole('button', { name: 'Demo' }).click()
		await nav(page).getByRole('link', { name: 'Map' }).click()
		await expect(
			alert(page, "The map isn't set up: Google Maps refused its key."),
		).toContainText('×2')
		await expect(placeSearch(page)).toHaveCount(0)
		await expect(alert(page, 'Something went wrong')).toHaveCount(0)
		expect(googleAsked).toBe(false)
	})

	test("when Google Maps can't load", async ({ page }) => {
		await signedIn(page, mapAnswers)
		await page.route('https://maps.googleapis.com/**', (route) => route.abort())
		await page.goto('/demo/map')
		await expect(
			alert(page, "The map couldn't load Google Maps. Refresh to try again."),
		).toBeVisible()
		await expect(alert(page, 'Something went wrong')).toHaveCount(0)
	})

	test('when its key is not set', async ({ page }) => {
		await signedIn(page, {
			...mapAnswers,
			'somefreq.keys.googleMapsApiKey': {
				error: {
					json: {
						message: "The map isn't set up: it has no Google Maps key.",
						code: -32000,
						data: { code: 'PRECONDITION_FAILED' },
					},
				},
			},
		})
		let googleAsked = false
		await page.route('https://maps.googleapis.com/**', (route) => {
			googleAsked = true
			return route.abort()
		})
		await page.goto('/demo/map')
		await expect(alert(page, "The map isn't set up: it has no Google Maps key.")).toBeVisible()
		await expect(alert(page, 'Something went wrong')).toHaveCount(0)
		expect(googleAsked).toBe(false)
	})
})

/** Where it is on the screen; it must be shown. */
async function box(shown: Locator) {
	const found = await shown.boundingBox()
	if (!found) throw new Error(`${shown} isn't shown`)
	return found
}

// The places it suggests for what's typed in the map's search: in a popover under the field, over
// everything, as the editor's slash menu is. Google Maps faked, with its places library, which
// suggests these two for anything; the fake's controls aren't stacked as Google's are, so nothing
// covering them is a guard, not a test of Google's own.
test('the map suggests places under its search, over everything, and goes to the one picked', async ({
	page,
}) => {
	await signedIn(page, {
		'somefreq.keys.googleMapsApiKey': answer('test-key'),
		'somefreq.mapMarker.select': answer([]),
	})
	await page.addInitScript(`
		class Map {
			constructor(box) {
				this.controls = { TOP_LEFT: { push: (control) => box.append(control) } }
			}
			getCenter() {}
			getZoom() {}
			setCenter(at) { window.centredOn = at }
		}
		const suggestion = (name) => ({
			placePrediction: {
				text: { toString: () => name },
				toPlace: () => ({
					fetchFields: async () => {},
					location: { lat: () => 53.76, lng: () => -2.7 },
				}),
			},
		})
		const places = {
			AutocompleteSessionToken: class {},
			AutocompleteSuggestion: {
				fetchAutocompleteSuggestions: async () => ({
					suggestions: [suggestion('Preston, UK'), suggestion('Prestwich, UK')],
				}),
			},
		}
		const libraries = { maps: { Map }, core: { ColorScheme: {} }, places }
		window.google = {
			maps: {
				ControlPosition: { TOP_LEFT: 'TOP_LEFT' },
				MapTypeControlStyle: {},
				importLibrary: (name) => (name in libraries ? Promise.resolve(libraries[name]) : new Promise(() => {})),
			},
		}
	`)
	await page.route('https://maps.googleapis.com/**', (route) => route.abort())
	await page.goto('/demo/map')
	const search = page.getByRole('searchbox', { name: 'Go to a place' })
	await search.fill('Pres')
	const preston = page.getByRole('button', { name: 'Preston, UK' })
	const prestwich = page.getByRole('button', { name: 'Prestwich, UK' })
	await expect(preston).toBeVisible()
	await expect(prestwich).toBeVisible()

	// In a popover under the field, lined up with its start and at least as wide.
	const field = await box(search)
	const shownIn = await box(page.locator('[popover]').filter({ has: preston }))
	expect(shownIn.y, 'under the field').toBeGreaterThanOrEqual(field.y + field.height)
	expect(Math.abs(shownIn.x - field.x), 'lined up with its start').toBeLessThan(1)
	expect(shownIn.width, 'at least as wide').toBeGreaterThanOrEqual(field.width - 1)
	// Nothing on the page covers either suggestion, the map's other controls below the field
	// included.
	for (const shown of [preston, prestwich]) {
		const centre = await box(shown)
		const onTop = await page.evaluate(
			({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.textContent?.trim(),
			{ x: centre.x + centre.width / 2, y: centre.y + centre.height / 2 },
		)
		expect(onTop).toBe(await shown.textContent().then((text) => text?.trim()))
	}

	await prestwich.click()
	await expect.poll(() => page.evaluate('window.centredOn')).toEqual({ lat: 53.76, lng: -2.7 })
	await expect(preston, 'closed once picked').toBeHidden()
	await expect(search).toHaveValue('')
})

// Every page's security policy (T-279): scripts by the answer's nonce only, with the map's extras for
// pages loaded signed in. Each page of Somefreq, its published ones (its sitemap's) among them, opened
// signed out and signed in, breaks none of it. Signed in here is the session cookie the server reads
// for the policy, and the page told it's signed in.
test('no page breaks its security policy, signed in or out', async ({ page, context, baseURL }) => {
	test.setTimeout(120_000)
	if (baseURL === undefined)
		throw new Error("Somefreq's checks are run at the address their config gives")
	const sitemap = await (await page.request.get('/sitemap.xml')).text()
	const published = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
		([, address = '']) => new URL(address).pathname,
	)
	const addresses = [
		...new Set([
			'/',
			...published,
			'/contact',
			'/c/branding',
			'/c/software-development',
			'/editor?seed=true',
			'/docs',
			'/glossary',
		]),
	]
	const violations: string[] = []
	await page.exposeFunction('policyViolated', (seen: string) => violations.push(seen))
	await page.addInitScript(() =>
		addEventListener('securitypolicyviolation', (event) => {
			const told: unknown = Reflect.get(window, 'policyViolated')
			if (typeof told === 'function')
				told(`${location.pathname}: ${event.violatedDirective} ${event.blockedURI}`)
		}),
	)
	for (const signIn of [false, true]) {
		if (signIn) {
			await signedIn(page)
			await context.addCookies([{ name: 'sitefreq-session', value: 'checked', url: baseURL }])
		}
		for (const address of signIn ? [...addresses, '/demo/map', '/account'] : addresses) {
			const answer = await page.goto(address)
			expect(answer?.headers()['content-security-policy'], address).toContain(
				"'strict-dynamic'",
			)
			// The app has started: Vue marks the element it's mounted on.
			await expect
				.poll(() => page.locator('#app').evaluate((app) => '__vue_app__' in app), address)
				.toBe(true)
			await page.waitForLoadState('networkidle')
		}
	}
	expect(violations).toEqual([])
})
