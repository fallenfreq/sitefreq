import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { steadyRequests } from './helpers'

// A first page that takes a while says "Loading…" in its place (T-237): the site's page says it
// (the test site's index.html, as docs/sites.md, "Its page", has it) until the app starts, which is
// once the first page's own code has arrived. Measured 2026-12-27: with the app's or a page's
// code held, Playwright's WebKit has the message in the page but drew nothing until the code
// arrived, and with a page's code held its page stayed unloaded meanwhile; Chrome drew the
// message, and with a page's code held its page had loaded.

/** Hold back the files whose address matches until the returned function lets them go. */
async function holdBack(page: Page, address: RegExp): Promise<() => void> {
	let letGo!: () => void
	const held = new Promise<void>((resolve) => (letGo = resolve))
	await page.route(address, async (route) => {
		await held
		await route.fallback()
	})
	return letGo
}

const loading = (page: Page) => page.getByText('Loading…', { exact: true })

test("the site's page says it is loading until the app starts, which replaces it", async ({
	page,
	browserName,
}) => {
	// Checked in Chrome. WebKit draws nothing and plays no animation then, so the message's delay
	// never runs out there.
	test.skip(browserName !== 'chromium', 'WebKit draws nothing before the code arrives')
	await steadyRequests(page)
	const iconFont: string[] = []
	page.on('request', (request) => {
		if (/\/MaterialSymbols[^/]*\.woff2$/.test(request.url())) iconFont.push(request.url())
	})
	const letGo = await holdBack(page, /\/assets\/index-[\w-]+\.js$/)
	await page.goto('/examples/code-page', { waitUntil: 'commit' })
	await expect(loading(page)).toBeAttached()
	// Hidden for its first 200 ms: its time set by hand, held still.
	const at = (ms: number) =>
		page.evaluate((ms) => {
			for (const animation of document.getAnimations()) {
				animation.pause()
				animation.currentTime = ms
			}
		}, ms)
	await at(199)
	await expect(loading(page)).toBeHidden()
	await at(200)
	await expect(loading(page)).toBeVisible()
	// The icon font (4.5 MB) isn't asked for until an icon is drawn, so the app's code never waits
	// behind it (T-280).
	expect(iconFont).toEqual([])
	letGo()
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
	await expect(loading(page)).toHaveCount(0)
	await expect.poll(() => iconFont.length).toBe(1)
})

const couldNotLoad = (page: Page) =>
	page.getByText("This page couldn't load. Refresh to try again.", { exact: true })
const beingUpdated = (page: Page) =>
	page.getByText('This page is being updated. Trying again…', { exact: true })

const appCode = /\/assets\/index-[\w-]+\.js$/
// As the server answers a file it hasn't: with the site's page, never kept by the browser unasked
// (WebKit otherwise reloads the failed answer from its cache).
const sitePage = {
	contentType: 'text/html',
	headers: { 'Cache-Control': 'private, no-cache' },
	body: '<!doctype html><title>x</title>',
}

// Just after a deploy, a file of the new version may not have reached the server asked yet, for a
// minute or so (T-325): the page reloads by itself until it has.
test("a file of the app's code missing, as just after a deploy, reloads the page until it's there", async ({
	page,
	browserName,
}) => {
	await steadyRequests(page)
	let loads = 0
	// Each held until let go.
	const held = () => {
		let letGo!: () => void
		const promise = new Promise<undefined>((resolve) => (letGo = () => resolve(undefined)))
		return { promise, letGo }
	}
	const second = held()
	const third = held()
	// The site's page hides its "Loading…" a minute, not 200 ms: only the page's own words show at once.
	await page.route(
		(url) => url.pathname === '/examples/code-page',
		async (route) => {
			const answer = await route.fetch()
			const body = (await answer.text()).replace(
				'0s 200ms both hidden-at-first',
				'0s 60s both hidden-at-first',
			)
			await route.fulfill({ response: answer, body })
		},
	)
	await page.route(appCode, async (route) => {
		loads += 1
		if (loads === 2) await second.promise
		if (loads === 3) await third.promise
		await (loads < 3 ? route.fulfill(sitePage) : route.fallback())
	})
	await page.goto('/examples/code-page')
	// The first reload says nothing new.
	await expect.poll(() => loads).toBe(2)
	await expect(loading(page)).toBeAttached()
	await expect(beingUpdated(page)).toHaveCount(0)
	// From the second it says the page is being updated, and again as the next load starts.
	second.letGo()
	await expect(beingUpdated(page)).toBeAttached()
	await expect.poll(() => loads).toBe(3)
	// Shown from the load's start, with no hidden moment: in Chrome, as WebKit draws nothing and
	// plays no animation until the app's code arrives.
	if (browserName === 'chromium') await expect(beingUpdated(page)).toBeVisible()
	else await expect(beingUpdated(page)).toBeAttached()
	await expect(loading(page)).toHaveCount(0)
	third.letGo()
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
	await expect(couldNotLoad(page)).toHaveCount(0)
})

test("the site's page says it couldn't load once its reloads have run 2 minutes, whether the app's code doesn't arrive or isn't code", async ({
	page,
}) => {
	await steadyRequests(page)
	// Time moves only as the check moves it.
	await page.clock.install()
	await page.clock.pauseAt(Date.now() + 1000)
	for (const answer of ['network failed', 'not code'] as const) {
		let loads = 0
		await page.route(appCode, (route) => {
			loads += 1
			return answer === 'network failed' ? route.abort() : route.fulfill(sitePage)
		})
		await page.goto('/examples/code-page')
		// A second at a time, until it says so.
		let seconds = 0
		await expect
			.poll(
				async () => {
					await page.clock.runFor(1000)
					seconds += 1
					return couldNotLoad(page).count()
				},
				{ message: answer, timeout: 90_000, intervals: [50] },
			)
			.toBe(1)
		expect(seconds, answer).toBeGreaterThanOrEqual(120)
		expect(loads, answer).toBeGreaterThan(5)
		await expect(couldNotLoad(page), answer).toHaveCount(1)
		await expect(page.getByRole('main')).toHaveCount(0)
		await expect(loading(page)).toHaveCount(0)
		await page.unroute(appCode)
	}
})

// A site may show something that never stops moving while it loads.
test("a spinner in the site's page doesn't stop its reloads", async ({ page }) => {
	await steadyRequests(page)
	await page.route(
		(url) => url.pathname === '/examples/code-page',
		async (route) => {
			const answer = await route.fetch()
			const body = (await answer.text()).replace(
				'Loading…</p>',
				'Loading…</p><span style="animation: 1s infinite hidden-at-first">*</span>',
			)
			await route.fulfill({ response: answer, body })
		},
	)
	let loads = 0
	await page.route(appCode, (route) => {
		loads += 1
		return route.fulfill(sitePage)
	})
	// Time moves only as the check moves it, a second at a time.
	await page.clock.install()
	await page.clock.pauseAt(Date.now() + 1000)
	await page.goto('/examples/code-page')
	await expect
		.poll(
			async () => {
				await page.clock.runFor(1000)
				return loads
			},
			{ intervals: [50] },
		)
		.toBeGreaterThanOrEqual(3)
	await expect(beingUpdated(page)).toBeAttached()
})

test("offline, the site's page says it couldn't load at once", async ({ page }) => {
	await steadyRequests(page)
	await page.addInitScript(() =>
		Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }),
	)
	let loads = 0
	await page.route(appCode, (route) => {
		loads += 1
		return route.abort()
	})
	await page.goto('/examples/code-page')
	await expect(couldNotLoad(page)).toHaveCount(1)
	// No reload: a first one would have come after 1 s.
	await page.waitForTimeout(1500)
	expect(loads).toBe(1)
	await expect(couldNotLoad(page)).toHaveCount(1)
})

test("the first page's own code missing reloads the page too, with no toast", async ({
	page,
	browserName,
}) => {
	// Accepted limit until Safari has WebKit's fix (owner, 2026-12-30): a page's code fetched ahead
	// of time (modulepreload) that failed stays failed in that tab, reloads included
	// (https://bugs.webkit.org/show_bug.cgi?id=270357). Passing here means it's shipped.
	test.fail(browserName === 'webkit', 'WebKit keeps a failed modulepreload until the tab closes')
	await steadyRequests(page)
	const editorCode = /\/assets\/TiptapEditorDemo-[\w-]+\.js$/
	let loads = 0
	await page.route(editorCode, (route) => {
		loads += 1
		return loads === 1 ? route.fulfill(sitePage) : route.fallback()
	})
	// Held still, so the page waits to reload: meanwhile the app isn't shown, and the site's page
	// still says "Loading…".
	await page.clock.install()
	await page.clock.pauseAt(Date.now() + 1000)
	await page.goto('/editor')
	await expect.poll(() => loads).toBe(1)
	await page.waitForTimeout(1500)
	await expect(loading(page)).toBeAttached()
	await page.clock.resume()
	await expect(page.locator('.tiptap.page-document').first()).toBeVisible()
	expect(loads).toBe(2)
	await expect(couldNotLoad(page)).toHaveCount(0)
})

test("a script that isn't the site's code failing doesn't make the site's page say it couldn't load", async ({
	page,
	browserName,
}) => {
	await steadyRequests(page)
	// Refused, as an ad blocker might: another site's module script, and a script at the site's
	// address that isn't its code (as Cloudflare adds); and a script written in the page that
	// fails. The app's code held.
	await page.route('https://elsewhere.test/**', (route) => route.abort())
	await page.route('**/cdn-cgi/**', (route) => route.abort())
	await page.route(
		(url) => url.pathname === '/examples/code-page',
		async (route) => {
			const answer = await route.fetch()
			// With the answer's nonce, so the page's security policy lets them run (T-279).
			const nonce = /'nonce-([^']+)'/.exec(
				answer.headers()['content-security-policy'] ?? '',
			)?.[1]
			// At the page's end, after the message, where Cloudflare puts its own.
			const body = (await answer.text()).replace(
				'</body>',
				`<script nonce="${nonce}">addEventListener('error', ({ target }) => { if (target instanceof HTMLScriptElement && target.src.startsWith('https://elsewhere.test/')) window.refusedElsewhere = true }, true)</script>`
					+ `<script type="module" async src="https://elsewhere.test/script.js" nonce="${nonce}"></script>`
					+ `<script src="/cdn-cgi/script.js" nonce="${nonce}"></script>`
					+ `<script nonce="${nonce}">throw new Error('a script written in the page')</script></body>`,
			)
			await route.fulfill({ response: answer, body })
		},
	)
	const refused = page.waitForEvent('requestfailed', (request) =>
		request.url().includes('/cdn-cgi/'),
	)
	const letGo = await holdBack(page, /\/assets\/index-[\w-]+\.js$/)
	await page.goto('/examples/code-page', { waitUntil: 'commit' })
	await refused
	// The page is read past the plain script only once its failure is handled, and the module's
	// own handler runs after the page's: in Chrome only, as WebKit reports it once the app's code
	// has arrived.
	await expect.poll(() => page.evaluate(() => document.readyState)).not.toBe('loading')
	if (browserName === 'chromium')
		await expect.poll(() => page.evaluate(() => 'refusedElsewhere' in window)).toBe(true)
	await expect(loading(page)).toHaveCount(1)
	await expect(couldNotLoad(page)).toHaveCount(0)
	letGo()
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test("the site's page says it is loading until the editor's code has arrived, then the editor shows without the page's header", async ({
	page,
}) => {
	await steadyRequests(page)
	const editorCode = /\/assets\/TiptapEditorDemo-[\w-]+\.js$/
	const letEditor = await holdBack(page, editorCode)
	const asked = page.waitForRequest(editorCode)
	await page.goto('/editor', { waitUntil: 'commit' })
	await asked
	// The app hasn't started: only the site's page shows.
	await expect(loading(page)).toBeAttached()
	await expect(page.getByRole('main')).toHaveCount(0)
	letEditor()
	await expect(page.locator('.tiptap.page-document').first()).toBeVisible()
	await expect(loading(page)).toHaveCount(0)
	await expect(page.getByRole('banner')).toHaveCount(0)
})

test('a first page sent to sign in still says it is loading as the browser leaves', async ({
	page,
}) => {
	await steadyRequests(page)
	// What the page's place says, each time it changes, told by the page itself: a page being left
	// can't be read from here (Chrome holds every question until the next has arrived).
	const said: string[] = []
	page.on('console', (message) => {
		const [, text] = /^page says: (.*)$/s.exec(message.text()) ?? []
		if (text !== undefined) said.push(text)
	})
	await page.addInitScript(() => {
		let last: string | undefined
		new MutationObserver(() => {
			const text = document.getElementById('app')?.textContent?.trim() ?? ''
			if (text !== last) console.log(`page says: ${(last = text)}`)
		}).observe(document, { subtree: true, childList: true, characterData: true })
	})
	// Signing in's page, held, as on a slow connection; answered blank in the end.
	let letGo!: () => void
	const held = new Promise<void>((resolve) => (letGo = resolve))
	await page.route('**/auth/login?**', async (route) => {
		await held
		await route.fulfill({ contentType: 'text/html', body: '' })
	})
	const leaving = page.waitForRequest('**/auth/login?**')
	await page.goto('/account', { waitUntil: 'commit' })
	await leaving
	await expect.poll(() => said.at(-1)).toBe('Loading…')
	// And still, a while after the browser started to leave.
	await new Promise((resolve) => setTimeout(resolve, 500))
	expect(said.at(-1)).toBe('Loading…')
	letGo()
})

test('back from sign-in goes to the page before a first page sent there, and to the page a link was on', async ({
	page,
}) => {
	await steadyRequests(page)
	await page.route('**/auth/login?**', (route) =>
		route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Sign in</title>' }),
	)
	const about = page.getByRole('heading', { level: 1 })
	// Opened from another page: sign-in takes its place, never drawn. Whether you're signed in is
	// answered once the page has loaded: a page that a script sends away while it's loading has its
	// place taken by the browser anyway.
	await page.goto('/examples/code-page')
	await expect(about).toBeVisible()
	let loaded!: () => void
	const pageLoaded = new Promise<void>((resolve) => (loaded = resolve))
	await page.route(
		(url) => url.href.includes('session.get'),
		async (route) => {
			await pageLoaded
			await route.fallback()
		},
	)
	page.once('load', () => loaded())
	await page.goto('/account', { waitUntil: 'commit' })
	await expect(page).toHaveURL(/\/auth\/login\?/)
	await page.goBack()
	await expect(page).toHaveURL(/\/examples\/code-page$/)
	await expect(about).toBeVisible()
	// From a link: the page it was on keeps its place.
	await page.getByRole('button', { name: 'Log in' }).click()
	await page.getByRole('link', { name: 'Log in' }).click()
	await expect(page).toHaveURL(/\/auth\/login\?/)
	await page.goBack()
	await expect(page).toHaveURL(/\/examples\/code-page$/)
	await expect(about).toBeVisible()
})
