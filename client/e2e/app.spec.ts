import type { Page, Route } from '@playwright/test'
import type { JSONContent, TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import {
	adminStartReplies,
	appMessages,
	box,
	breakpoints,
	css,
	fakeReplies,
	finishFades,
	fontLoaded,
	inRgb,
	moveTo,
	openTests,
	PUBLISHED_PAGE_ADDRESS,
	publishedPageAnswer,
	Refusal,
	settle,
	slugAsked,
	steadyRequests,
	storedPage,
	typeAtEnd,
	useTheme,
	type Json,
} from './helpers'

// App screens: outside documents, a layout queries the layout around it.

test('the site nav swaps its links for a menu button when it is narrow', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await page.goto('/')
	await useTheme(page, themeClass)
	const nav = page.locator('.site-nav')
	const links = nav.locator('.nav-links.sl-hide-below-sm')
	const menu = nav.locator('.sl-show-below-sm')
	const { sm } = breakpoints() as { sm: number }

	for (const viewport of [1440, sm - 40]) {
		await page.setViewportSize({ width: viewport, height: 900 })
		await settle(page)
		const wide = (await box(nav)).width > sm
		if (viewport < sm) expect(wide, 'the nav is narrow in a narrow window').toBe(false)
		expect(await links.isVisible(), `links at ${viewport}px`).toBe(wide)
		expect(await menu.isVisible(), `menu button at ${viewport}px`).toBe(!wide)
	}
})

// The phone menu lines up with its button's end, so a change of width would move its left edge:
// a closed group's links count towards it, hidden and taking no room.
test("the site's phone menu keeps its width when a group opens", async ({ page, themeClass }) => {
	await steadyRequests(page)
	await page.goto('/')
	await useTheme(page, themeClass)
	await page.setViewportSize({ width: 390, height: 844 })
	await settle(page)
	await page.getByRole('button', { name: 'Menu' }).click()
	// Not its button's tooltip, which shows while the pointer rests on it.
	const menu = page.locator('.site-nav [popover="auto"]:popover-open')
	const link = menu.getByRole('link', { name: 'Second' })
	await expect(link, 'hidden while its group is closed').toBeHidden()
	const group = menu.getByRole('group').filter({ hasText: 'Collections' })
	// The group's heading row, the <summary> its <details> opens by.
	const heading = group.locator('summary')
	expect((await box(group)).height, 'a closed group is as tall as its heading').toBe(
		(await box(heading)).height,
	)
	const closed = await box(menu)
	await heading.click()
	await expect(link).toBeVisible()
	const open = await box(menu)
	expect(open.left, 'the left edge stays').toBe(closed.left)
	expect(open.width, 'the width stays').toBe(closed.width)
})

// An icon is its name drawn by a font, so a screen reader would read "info About" were it not hidden.
test("the site nav's names are its words alone, without its icons' names", async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await page.goto('/')
	await useTheme(page, themeClass)
	const nav = page.locator('.site-nav')
	const link = (name: string) => nav.getByRole('link', { name, exact: true })
	await nav.getByRole('button', { name: 'Collections', exact: true }).click()
	await expect(link('First')).toBeVisible()
	await page.keyboard.press('Escape')

	await page.setViewportSize({ width: 390, height: 844 })
	await settle(page)
	await nav.getByRole('button', { name: 'Menu', exact: true }).click()
	await expect(link('A page in code')).toBeVisible()
	const group = nav.getByRole('group')
	await expect(group).toMatchAriaSnapshot('- group: Collections')
	await group.locator('summary').click()
	await expect(link('First')).toBeVisible()
})

test('a page starts as far below the site nav as the nav sits below the top', async ({
	page,
	themeClass,
}) => {
	// A page with a title adds no room of its own.
	await steadyRequests(page)
	await page.goto('/examples/code-page')
	await useTheme(page, themeClass)
	await page.evaluate(() => window.scrollTo(0, 0))
	const nav = await box(page.locator('.site-nav'))
	expect(nav.top, 'the theme leaves room above the nav').toBeGreaterThan(0)
	const below = (await box(page.locator('main h1'))).top - nav.bottom
	expect(Math.abs(below - nav.top), 'room above the title').toBeLessThanOrEqual(1)
})

// The editor brings its own bars: the site's header and footer never show around it, not even
// while it loads (the address being opened is asked about before its page is known).
test("the editor shows its own bars, never the site's header or footer", async ({
	page,
	themeClass,
}) => {
	await page.addInitScript(() => {
		const seen = { header: false, footer: false }
		Object.assign(window, { seen })
		new MutationObserver(() => {
			seen.header ||= document.querySelector('header .site-nav') !== null
			seen.footer ||= document.querySelector('footer') !== null
		}).observe(document, { childList: true, subtree: true })
	})
	await openTests(page, themeClass)
	expect(await page.evaluate(() => Reflect.get(window, 'seen'))).toEqual({
		header: false,
		footer: false,
	})
	expect((await box(page.locator('.editor-top-bar'))).top, 'the bars at the top').toBe(0)
	// Leaving brings them back.
	await moveTo(page, '/examples/code-page')
	await expect(page.getByRole('banner')).toBeVisible()
	await expect(page.getByRole('contentinfo')).toBeVisible()
})

test('while writing, the page scrolls on until its last line sits under the bars', async ({
	page,
	themeClass,
}) => {
	const scrollToTheEnd = () =>
		page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
	const lastUnderTheBars = () =>
		page.evaluate(() => {
			const bars = document.querySelector('.editor-top-bar')!.getBoundingClientRect()
			const last = document
				.querySelector('.tiptap.page-document')!
				.lastElementChild!.getBoundingClientRect()
			return Math.round(last.top - bars.bottom)
		})

	await openTests(page, themeClass)
	await scrollToTheEnd()
	await settle(page)
	expect(
		Math.abs(await lastUnderTheBars()),
		'the last line just under the bars',
	).toBeLessThanOrEqual(1)

	// A published page ends with the footer, straight after the content.
	const end = () =>
		page.evaluate(() => {
			const content = document.querySelector('main')!.getBoundingClientRect()
			const footer = document.querySelector('footer')!.getBoundingClientRect()
			// The page margin, which the header has above it.
			const margin = document.querySelector('header')!.getBoundingClientRect().top + scrollY
			return { content: content.bottom, footer, margin }
		})
	// Longer than the screen: under a short page, the room left is between it and the footer.
	const lines = Array.from({ length: 60 }, (_, n) => ({
		type: 'paragraph',
		content: [{ type: 'text', text: `Line ${n + 1}` }],
	}))
	await fakeReplies(page, { 'Pages.getBySlug': storedPage('home', 'Home', lines) })
	await page.goto('/')
	await useTheme(page, themeClass)
	await expect(page.locator('main p')).toHaveCount(60)
	await scrollToTheEnd()
	await settle(page)
	const at = await end()
	expect(Math.abs(at.footer.top - at.content - at.margin), 'no room added').toBeLessThanOrEqual(1)
})

/** API calls whose address holds `text` are never answered. */
const never = (page: Page, text: string) =>
	page.route(
		(url) => url.href.includes(text),
		() => {
			// Never answered.
		},
	)

/** Finishes once a call whose address holds `text` is sent. */
const sent = (page: Page, text: string) =>
	page.waitForRequest((request) => request.url().includes(text))

test("a stored page sits on the page's line, as an app screen does", async ({
	page,
	themeClass,
}) => {
	// The home page, whatever the database holds: a plain heading and paragraph, with no
	// spacing of their own.
	await steadyRequests(page)
	await fakeReplies(page, {
		'Pages.getBySlug': storedPage('home', 'Home', [
			{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Home' }] },
			{ type: 'paragraph', content: [{ type: 'text', text: 'A paragraph.' }] },
		]),
	})
	await page.goto('/')
	await useTheme(page, themeClass)
	const title = page.locator('main h1')
	await expect(title).toHaveText('Home')
	const nav = await box(page.locator('.site-nav'))
	expect((await box(title)).left, 'off the screen edge').toBeGreaterThan(0)
	expect(Math.abs((await box(title)).left - nav.left)).toBeLessThanOrEqual(1)
})

// The home page is a made page like any other, so an admin gets to the editor from it, and back.
test('the home page has an Edit button, for an admin only', async ({ page, themeClass }) => {
	await steadyRequests(page)
	const home = storedPage('home', 'Home', [
		{ type: 'paragraph', content: [{ type: 'text', text: 'Welcome.' }] },
	])
	const edit = page.getByRole('link', { name: 'Edit', exact: true })
	await fakeReplies(page, { 'session.get': null, 'Pages.getBySlug': home })
	await page.goto('/')
	await useTheme(page, themeClass)
	await expect(page.getByText('Welcome.')).toBeVisible()
	await expect(edit, 'a visitor').toHaveCount(0)

	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'Pages.getBySlug': { pageId: 1, version: 1, ...home },
	})
	await page.goto('/')
	await useTheme(page, themeClass)
	await edit.click()
	await expect(page).toHaveURL(/\/editor\/home$/)
	await expect(page.locator('.tiptap.page-document p').first()).toHaveText('Welcome.')
	await page.getByRole('button', { name: 'Exit' }).click()
	await expect(page).toHaveURL((url) => url.pathname === '/')
	await expect(edit).toBeVisible()
})

// Both pages seen before, so nothing says "Loading…" between them: one page's blocks were turned into
// the next's, and what the reader had done to one (a code block scrolled sideways) stayed on the other.
test('a page opened from another starts afresh', async ({ page, themeClass }) => {
	await steadyRequests(page)
	const pageOf = (pageId: number, slug: string) => ({
		pageId,
		...storedPage(slug, slug, [
			{ type: 'codeBlock', content: [{ type: 'text', text: `${slug} `.repeat(200) }] },
		]),
	})
	await fakeReplies(page, {
		'Pages.getBySlug': (_address, input) =>
			JSON.stringify(input).includes('other') ? pageOf(2, 'other') : pageOf(1, 'home'),
	})
	const code = (slug: string) => page.locator('main pre').filter({ hasText: slug })
	// How far the block, or what scrolls in it, is scrolled sideways.
	const scrolled = (slug: string) =>
		code(slug).evaluate((pre) =>
			Math.max(...[pre, ...pre.querySelectorAll('*')].map((part) => part.scrollLeft)),
		)
	await page.goto('/')
	await useTheme(page, themeClass)
	await expect(code('home')).toBeVisible()
	await moveTo(page, '/other')
	await expect(code('other')).toBeVisible()
	await moveTo(page, '/')
	await expect(code('home')).toBeVisible()
	await code('home').evaluate((pre) => {
		for (const part of [pre, ...pre.querySelectorAll('*')]) part.scrollLeft = 100
	})
	expect(await scrolled('home')).toBe(100)
	await moveTo(page, '/other')
	await expect(code('other')).toBeVisible()
	expect(await scrolled('other')).toBe(0)
})

// A visitor's page is drawn by the same blocks as the editor, so with their own look (ownLook.ts).
test("a stored page's blocks are drawn with their own look", async ({ page }) => {
	await steadyRequests(page)
	const text = (text: string) => [{ type: 'text', text }]
	await fakeReplies(page, {
		'Pages.getBySlug': storedPage('home', 'Home', [
			{ type: 'heading', attrs: { level: 1 }, content: text('Home') },
			{
				type: 'bulletList',
				content: [
					{ type: 'listItem', content: [{ type: 'paragraph', content: text('Item') }] },
				],
			},
			{
				type: 'paragraph',
				content: [{ type: 'text', text: 'Bold', marks: [{ type: 'bold' }] }],
			},
		]),
	})
	await page.goto('/')
	await expect(page.locator('main .page-content h1')).toHaveClass('sf sf-heading-1')
	await expect(page.locator('main .page-content ul')).toHaveClass('sf')
	await expect(page.locator('main .page-content li')).toHaveClass('sf')
	await expect(page.locator('main .page-content strong')).toHaveClass('sf')
	await expect(page.locator('main .page-content p:has(strong)')).toHaveClass('sf')
})

test("a page in a collection's sheet sits on the sheet's line, and bleeds to its edges", async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'Tags.getBySlug': { tagId: 1, name: 'A collection', slug: 'test', published: true },
		'Pages.listByCollection': [],
		'Pages.getBySlug': storedPage('in-sheet', 'In the sheet', [
			{ type: 'paragraph', content: [{ type: 'text', text: 'On the line' }] },
			{
				type: 'div',
				attrs: { class: 'sl-bleed sf-depth-1', id: 'bleed' },
				content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Edge to edge' }] }],
			},
		]),
	})
	await page.goto('/c/test?open=in-sheet')
	await useTheme(page, themeClass)
	const sheet = page.locator('.sheet')
	const paragraph = sheet.getByText('On the line')
	await expect(paragraph).toBeVisible()
	await finishFades(page)

	const body = await box(sheet.locator('.sheet-body'))
	const line = (await box(sheet.locator('.sheet-bar'))).left
	const text = await box(paragraph)
	const bleed = await box(sheet.locator('#bleed'))
	expect(text.left - body.left, 'the sheet has a margin').toBeGreaterThan(1)
	expect(
		Math.abs(text.left - line),
		'the text starts where the top row does',
	).toBeLessThanOrEqual(1)
	expect(Math.abs(bleed.left - body.left), 'the bleed reaches the left edge').toBeLessThanOrEqual(
		1,
	)
	expect(
		Math.abs(bleed.right - body.right),
		'the bleed reaches the right edge',
	).toBeLessThanOrEqual(1)
})

/** A collection whose sheet opens `in-sheet`, a page of one paragraph; other pages can be listed. */
const sheetCollection = (listed: { slug: string; name: string }[] = []) => ({
	'Tags.getBySlug': { tagId: 1, name: 'A collection', slug: 'test', published: true },
	'Pages.listByCollection': listed.map((p) => ({ ...p, imageUrl: null })),
	'Pages.getBySlug': storedPage('in-sheet', 'In the sheet', [
		{ type: 'paragraph', content: [{ type: 'text', text: 'Shown to the end' }] },
	]),
})

// TipTap calls the box it draws a page in a text field, which a visitor would hear round the page.
test('a published page is read as its content, not as a text field', async ({ page }) => {
	await steadyRequests(page)
	await fakeReplies(page, sheetCollection())
	for (const [address, place] of [
		['/', page.getByRole('main')],
		['/c/test?open=in-sheet', page.getByRole('dialog')],
	] as const) {
		await page.goto(address)
		await expect(place.getByText('Shown to the end')).toBeVisible()
		await expect(place.getByRole('textbox'), `a text field at ${address}`).toHaveCount(0)
	}
})

// An icon is its name drawn by the icon font: translated ("mode sombre"), it draws as words.
test("a browser's translation leaves the app's icons as they are", async ({ page }) => {
	await steadyRequests(page)
	await fakeReplies(page, sheetCollection())
	await page.goto('/')
	await expect(page.getByRole('switch', { name: 'Dark mode' })).toBeVisible()
	// The words a translation would change: those not marked to be left (`translate`, inherited).
	const translatable = await page.evaluate(() => {
		const words: string[] = []
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
		while (walker.nextNode()) {
			const { parentElement, textContent } = walker.currentNode
			if (parentElement?.translate && textContent?.trim()) words.push(textContent.trim())
		}
		return words
	})
	expect(translatable, 'the header is translated').not.toEqual([])
	for (const name of ['expand_more', 'light_mode', 'dark_mode'])
		expect(translatable).not.toContain(name)
})

test('an icon draws nothing, not its name, when the icon font has not arrived', async ({
	page,
}) => {
	await steadyRequests(page)
	const icon = page.getByRole('navigation').locator('.material-symbols-rounded').first()
	const fontIs = () =>
		page.evaluate(
			() =>
				[...document.fonts].find((font) => font.family.includes('Material Symbols'))
					?.status,
		)
	/** Whether the icon's name draws anything: its picture with and without it. */
	const draws = async () => {
		const before = await icon.screenshot()
		await icon.evaluate((el) => (el.textContent = ''))
		return !before.equals(await icon.screenshot())
	}
	await page.goto('/examples/code-page')
	await expect(icon).toBeVisible()
	await expect.poll(fontIs).toBe('loaded')
	expect(await draws(), 'with the font').toBe(true)
	// Refused, the browser goes to the next font at once, as it does after about 3 s of waiting.
	await page.route(/\/MaterialSymbols[^/]*\.woff2$/, (route) => route.abort())
	await page.goto('/examples/code-page')
	await expect(icon).toBeVisible()
	await expect.poll(fontIs).toBe('error')
	expect(await draws(), 'without the font').toBe(false)
})

test("a page closed in a collection's sheet still shows as the sheet slides away", async ({
	page,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, sheetCollection())
	// The theme draws its coming in: it slides from its edge (T-016).
	await page.addInitScript(() => {
		const moved: string[] = []
		Object.assign(window, { moved })
		addEventListener(
			'transitionrun',
			({ target, propertyName }) => {
				if (target instanceof Element && target.matches('.sheet')) moved.push(propertyName)
			},
			true,
		)
	})
	await page.goto('/c/test?open=in-sheet')
	const sheet = page.locator('.sheet')
	await expect(sheet.getByText('Shown to the end')).toBeVisible()
	await finishFades(page)
	expect(await page.evaluate(() => Reflect.get(window, 'moved')), 'it came in').toContain(
		'translate',
	)

	// The page's text as the sheet starts to slide away.
	const shownAsItLeaves = sheet.evaluate(
		(sheet) =>
			new Promise<string>((resolve) =>
				new MutationObserver((_, watching) => {
					if (!sheet.classList.contains('sf-is-leaving')) return
					watching.disconnect()
					resolve(sheet.querySelector('.page-content')?.textContent ?? '')
				}).observe(sheet, { attributeFilter: ['class'] }),
			),
	)
	await page.getByRole('button', { name: 'Close' }).click()
	expect(await shownAsItLeaves).toBe('Shown to the end')
	await expect(sheet).toHaveCount(0)
	await expect(page.getByText('Shown to the end'), 'nothing of it left').toHaveCount(0)
})

test("another page opened in a collection's sheet leaves nothing of the one before", async ({
	page,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, sheetCollection([{ slug: 'gone', name: 'Not there' }]))
	await page.goto('/c/test?open=in-sheet')
	const sheet = page.locator('.sheet')
	await expect(sheet.getByText('Shown to the end')).toBeVisible()

	// The next page isn't found: the sheet stays, and the page before it goes.
	await fakeReplies(page, { 'Pages.getBySlug': null })
	await page.getByRole('link', { name: 'Not there' }).click()
	await expect(sheet.getByText('Page not found.')).toBeVisible()
	await expect(sheet.getByText('Shown to the end'), 'nothing of the page before').toHaveCount(0)
})

// Sign-in can land after a page's public copy is asked for, at once or later. The read moves to the
// admin's copy, and the public copy stays on screen until it arrives: the home page went blank
// meanwhile. The copy of another page or collection never stays: a collection moved to while the
// admin's list loaded kept the list before.
test('sign-in landing keeps the page on screen, and never another page', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	// Who's signed in and the admin's copies, each held until let through.
	const held: Record<string, Promise<void>> = {}
	const hold = (call: string) => {
		let release!: () => void
		held[call] = new Promise<void>((resolve) => (release = resolve))
		return release
	}
	let published = true
	const home = (slug: string, copy: string) =>
		storedPage(slug, 'Home', [
			{ type: 'paragraph', content: [{ type: 'text', text: `The ${copy} home.` }] },
		])
	const replies = (call: string, input: { slug?: string; collectionSlug?: string }) => {
		const copy = call.startsWith('admin') ? 'admin' : 'public'
		if (call === 'session.get')
			return { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }
		if (call in adminStartReplies) return adminStartReplies[call]
		if (call.endsWith('Tags.getBySlug'))
			return { tagId: 1, name: input.slug, slug: input.slug, published: true }
		if (call.endsWith('Pages.getBySlug')) return home(input.slug!, copy)
		if (call.endsWith('Pages.listByCollection'))
			return [{ slug: 'listed', name: `${copy} in ${input.collectionSlug}`, imageUrl: null }]
		return undefined
	}
	// As fakeReplies does: a batch with other calls in it goes to the API for theirs.
	await page.route('**/trpc/**', async (route) => {
		const url = new URL(route.request().url())
		const calls = url.pathname.replace('/trpc/', '').split(',')
		const inputs = JSON.parse(url.searchParams.get('input') ?? '{}')
		const answers = calls.map((call, at) => replies(call, inputs[at]?.json ?? {}))
		if (answers.every((answer) => answer === undefined)) return route.fallback()
		await Promise.all(
			Object.entries(held).map(
				([name, wait]) => calls.some((call) => call.startsWith(name)) && wait,
			),
		)
		const real = answers.includes(undefined) ? await (await route.fetch()).json() : []
		return route.fulfill({
			json: answers.map((answer, at) =>
				answer === undefined ? real[at] : { result: { data: { json: answer } } },
			),
		})
	})
	// The public copy of a page, read at its own address: none while it isn't published.
	await page.route(PUBLISHED_PAGE_ADDRESS, (route) =>
		route.fulfill(
			publishedPageAnswer(
				published ? home(slugAsked(route.request().url()), 'public') : null,
			),
		),
	)
	const asked = (call: string) => page.waitForRequest((request) => request.url().includes(call))

	let letThrough = hold('adminPages.')
	let adminRead = asked('adminPages.getBySlug')
	await page.goto('/')
	await useTheme(page, themeClass)
	await adminRead
	await settle(page)
	const text = page.getByRole('main').getByText(/^The \w+ home\.$/)
	await expect(text, 'while the admin copy loads').toHaveText('The public home.')
	letThrough()
	await expect(text).toHaveText('The admin home.')

	// Not published, the public read finds nothing, which doesn't stand in: there is a page.
	published = false
	letThrough = hold('adminPages.')
	adminRead = asked('adminPages.getBySlug')
	await page.goto('/')
	await adminRead
	await settle(page)
	await expect(page.locator('main').getByText('Loading…')).toBeVisible()
	await expect(page.getByText('Nothing here yet.'), 'not published').toHaveCount(0)
	letThrough()
	await expect(text).toHaveText('The admin home.')

	// A collection's list is asked for after sign-in is known, unless that's slow. Then a collection
	// seen before, while the admin's list still loads: its own public list shows, not the one before.
	const letSignIn = hold('session.get')
	letThrough = hold('adminPages.')
	await page.goto('/c/second')
	await expect(page.getByText('public in second')).toBeVisible()
	await moveTo(page, '/c/first')
	await expect(page.getByText('public in first')).toBeVisible()
	adminRead = asked('adminPages.listByCollection')
	letSignIn()
	await adminRead
	await settle(page)
	await expect(page.getByText('public in first'), 'while the admin list loads').toBeVisible()
	await moveTo(page, '/c/second')
	await expect(page.getByText('public in second')).toBeVisible()
	await expect(page.getByText('public in first'), 'the collection before').toHaveCount(0)
	letThrough()
	await expect(page.getByText('admin in second')).toBeVisible()
})

test('opening a page logs nothing', async ({ page }) => {
	const logged = appMessages(page, ['log', 'info', 'warning', 'error'])
	await steadyRequests(page)
	await page.goto('/examples/code-page')
	await expect(page.locator('main h1')).toHaveText('A page in code')
	await settle(page)
	expect(logged).toEqual([])
})

// The app starts only once the theme's stylesheet is in: started before it, the page's first look
// has no theme, and every colour fades from there when the stylesheet lands (Safari, T-173). The
// stylesheet is slowed so the race is run every time.
test('on a first load with a slow theme, the page shows first in its theme', async ({ page }) => {
	const colours = () => {
		const style = getComputedStyle(document.body)
		return `${style.backgroundColor} ${style.color}`
	}
	// The page's colours when the app first shows anything.
	await page.addInitScript(() => {
		new MutationObserver((_, observer) => {
			if (!document.querySelector('#app')?.firstElementChild) return
			observer.disconnect()
			const style = getComputedStyle(document.body)
			Object.assign(window, { firstColours: `${style.backgroundColor} ${style.color}` })
		}).observe(document, { childList: true, subtree: true })
	})
	await steadyRequests(page)
	await page.route('**/styles/sf-system*', async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 500))
		await route.fallback()
	})
	await page.goto('/examples/code-page')
	await expect(page.locator('main h1')).toHaveText('A page in code')
	await settle(page)
	expect(
		await page.evaluate(() => (window as unknown as { firstColours: string }).firstColours),
	).toBe(await page.evaluate(colours))
})

// The sheet follows the theme's breakpoint for narrow screens. It waited for the theme to load,
// and with the theme already loaded, stopping the wait threw.
test('a collection opened once the theme has loaded logs no errors', async ({ page }) => {
	const errors = appMessages(page, ['error'])
	await steadyRequests(page)
	await fakeReplies(page, sheetCollection())
	await page.goto('/examples/code-page')
	await page.waitForFunction(
		() =>
			// The app is there once its first page is ready.
			(document.querySelector('#app') as any).__vue_app__?.config.globalProperties.$pinia
				.state.value.themeTokens?.hydrated,
	)
	await moveTo(page, '/c/test?open=in-sheet')
	await expect(page.locator('.sheet').getByText('Shown to the end')).toBeVisible()
	expect(errors).toEqual([])
})

// The editor opens a stored page as signed in as an admin, the page faked like the ones above.
async function openStored(page: Page, themeClass: string | null, stored: Json) {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'Pages.getBySlug': stored,
	})
	await page.goto('/editor/stored')
	await useTheme(page, themeClass)
}

/** A stored page holding one paragraph, as the editor's read sends it. */
const oneParagraph = {
	pageId: 1,
	version: 1,
	...storedPage('stored', 'Stored', [
		{ type: 'paragraph', content: [{ type: 'text', text: 'A paragraph.' }] },
	]),
}

// Opening a page isn't an edit: the editor opens with it, outside the undo history. Undo after it
// opened took the page back out, for Save to store the empty page.
test('undo goes back no further than a stored page as it opened in the editor', async ({
	page,
	themeClass,
}) => {
	await openStored(page, themeClass, oneParagraph)
	const text = page.locator('.tiptap.page-document p').first()
	await expect(text).toHaveText('A paragraph.')
	// The page shows before the editor puts its own cursor in, a moment later, here at the page's
	// start (rememberCursor.ts): a cursor put in before then is moved. The editor has focus once it has.
	await expect(page.locator('.tiptap.page-document').first()).toBeFocused()
	await page.evaluate(() =>
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.commands.focus('end'),
	)
	// A letter typed and undone, so Undo is known to reach the editor; then once more.
	await page.keyboard.type('x')
	await expect(text).toHaveText('A paragraph.x')
	for (const press of ['the letter', 'once more']) {
		await page.keyboard.press('ControlOrMeta+z')
		await settle(page)
		await expect(text, press).toHaveText('A paragraph.')
	}
})

// A stored page that can't open says so, with no editor: Save can't store what was read of it over
// it, or make a new page at its address.
test("a stored page that can't open says so, with no editor to save", async ({
	page,
	themeClass,
}) => {
	const unopenable = "This page can't be opened."
	const cases: [string, Json, string][] = [
		[
			'not valid',
			{ pageId: 1, ...storedPage('stored', 'Stored', [{ type: 'noSuchBlock' }]) },
			unopenable,
		],
		['not JSON', { ...oneParagraph, contentJson: 'not JSON' }, unopenable],
		['JSON, not a document', { ...oneParagraph, contentJson: 'null' }, unopenable],
		['not there', null, "There's no page at this address."],
	]
	for (const [name, stored, message] of cases) {
		await openStored(page, themeClass, stored)
		await expect(page.getByText(message), name).toBeVisible()
		await expect(page.locator('.tiptap.page-document'), name).toHaveCount(0)
		// Without the site's header, Exit is the way out.
		await expect(page.getByRole('button', { name: 'Exit' }), name).toBeVisible()
	}
	await pressExit(page)
	await expect(page, 'Exit: home').toHaveURL((url) => url.pathname === '/')

	// A page that opens, then fails to arrive when it's fetched again.
	await openStored(page, themeClass, oneParagraph)
	await expect(page.locator('.tiptap.page-document p').first()).toHaveText('A paragraph.')
	await page.route(
		(url) => url.pathname.includes('adminPages.getBySlug'),
		(route) => route.abort(),
	)
	await page.reload()
	await expect(page.getByText("This page couldn't be loaded.")).toBeVisible()
	await expect(page.locator('.tiptap.page-document')).toHaveCount(0)
})

// Save in the code view stored the code itself: the page became one code block.
test('Save in the code view saves the page, with the changes made to its code', async ({
	page,
	themeClass,
}) => {
	await openStored(page, themeClass, oneParagraph)
	await expect(page.locator('.tiptap.page-document p').first()).toHaveText('A paragraph.')
	let saved: JSONContent | null = null
	await page.route(
		(url) => url.pathname.includes('adminPages.save'),
		(route) => {
			saved = JSON.parse(route.request().postDataJSON()[0].json.contentJson)
			return route.fulfill({ json: [{ result: { data: { json: { version: 2 } } } }] })
		},
	)
	const codeView = page.getByRole('button', { name: 'Code view' })
	await codeView.click()
	await expect(codeView).toHaveAttribute('aria-pressed', 'true')
	const writeCode = async (code: string) => {
		await page.locator('.tiptap.page-document:visible').click()
		await page.keyboard.press('ControlOrMeta+a')
		await page.keyboard.type(code)
	}
	const save = bars(page).getByRole('button', { name: /^Save/ })
	// Code the page can't read isn't saved, and says so.
	await writeCode('<marquee>Moving</marquee>')
	await save.click()
	await expect(
		page.getByText("Not saved: The page can't read <marquee> in this code."),
	).toBeVisible()
	expect(saved).toBeNull()
	await writeCode('<p>From the code.</p>')
	await save.click()
	await expect.poll(() => saved).not.toBeNull()
	const blocks = (saved as JSONContent | null)?.content?.map((block) => [
		block.type,
		block.content?.map((text) => text.text).join(''),
	])
	expect(blocks).toEqual([['paragraph', 'From the code.']])
	await expect(codeView, 'still in the code view').toHaveAttribute('aria-pressed', 'true')
})

const leaveQuestion = (page: Page) =>
	page.getByRole('dialog', { name: 'Leave without saving your changes?' })
/** The editor's bars, where Save and Exit are. */
const bars = (page: Page) => page.locator('.editor-top-bar')
/**
 * Save saying a stored page has edits it would keep, as leaving asks about: "Save", where it says
 * "Saved" without any.
 */
const saysUnsaved = (page: Page) => bars(page).getByRole('button', { name: 'Save', exact: true })
/** Save saying the page is saved. */
const saysSaved = (page: Page) => bars(page).getByRole('button', { name: 'Saved', exact: true })
/** The messages the app shows, which screen readers are told of. */
const messages = (page: Page) => page.locator('[aria-live="polite"]')

/** Press Save, whatever it says. */
const pressSave = (page: Page) => bars(page).getByRole('button', { name: /^Save/ }).click()
/** Press the editor's Exit. */
const pressExit = (page: Page) => page.getByRole('button', { name: 'Exit' }).click()

/**
 * Whether closing the tab asks first (the browser's own question, answered Stay). WebKit closes a page
 * that takes over 50 ms to answer without asking, so it's closed once the page has gone quiet, as it
 * has by the time a person reaches for the tab.
 */
async function closingAsks(page: Page): Promise<boolean> {
	const isQuiet = () =>
		page.evaluate(async () => {
			for (let turn = 0; turn < 5; turn++) {
				const from = performance.now()
				await new Promise((done) => setTimeout(done, 10))
				if (performance.now() - from > 50) return false
			}
			return true
		})
	await expect.poll(isQuiet, 'the page has gone quiet').toBe(true)
	let asked = false
	// Answered before it counts as asked, as a test ending with the question still open fails.
	page.once('dialog', async (dialog) => {
		await dialog.dismiss()
		asked = dialog.type() === 'beforeunload'
	})
	await page.close({ runBeforeUnload: true })
	// Answered Stay, the tab stays; with no question, it's gone.
	await expect.poll(() => asked || page.isClosed()).toBe(true)
	return asked
}

// Leaving the editor dropped what wasn't saved, without a word: Exit, Back, another page in the
// editor, closing the tab.
test('leaving a page with unsaved edits asks first, and Cancel keeps them', async ({
	page,
	themeClass,
}) => {
	await openStored(page, themeClass, oneParagraph)
	// A page of the app before it, for Back.
	await moveTo(page, '/examples/code-page')
	await moveTo(page, '/editor/stored')
	const text = page.locator('.tiptap.page-document p').first()
	await expect(text).toHaveText('A paragraph.')
	await typeAtEnd(page, ' Typed.')
	const question = leaveQuestion(page)
	const ways: [string, () => Promise<unknown>][] = [
		['Exit', () => pressExit(page)],
		['Back', () => page.goBack()],
		['another page in the editor', () => moveTo(page, '/editor?seed=true')],
	]
	for (const [way, leave] of ways) {
		await leave()
		await expect(question, way).toBeVisible()
		await question.getByRole('button', { name: 'Cancel' }).click()
		await expect(question, way).toBeHidden()
		await expect(page, way).toHaveURL(/\/editor\/stored$/)
		await expect(text, way).toHaveText('A paragraph. Typed.')
	}
	// A question straight after another stays: the dialog took the first one's late close (Chrome)
	// as Cancel for the second.
	await pressExit(page)
	await expect(question).toBeVisible()
	// Cancel, then Back in the same moment, faster than a person.
	await page.evaluate(() => {
		const buttons = document.querySelectorAll<HTMLButtonElement>('dialog[open] button')
		;[...buttons].find((button) => button.textContent?.trim() === 'Cancel')!.click()
		history.back()
	})
	await expect(question).toBeVisible()
	await settle(page)
	await settle(page)
	await expect(question, 'still asking').toBeVisible()
	await question.getByRole('button', { name: 'Cancel' }).click()
	await expect(page).toHaveURL(/\/editor\/stored$/)

	// Left for another page in the editor, the edits made there are asked about too.
	await moveTo(page, '/editor?seed=true')
	await question.getByRole('button', { name: 'Leave' }).click()
	await expect(page).toHaveURL(/\/editor\?seed=true$/)
	const demo = page.locator('.tiptap.page-document').first()
	await typeAtEnd(page, 'Typed in the demo.')
	await expect(demo).toContainText('Typed in the demo.')
	expect(await closingAsks(page), 'closing the tab').toBe(true)
	await expect(demo, 'kept on Stay').toContainText('Typed in the demo.')
})

// Code typed in the code view goes into the page only on leaving the code view or on Save.
test('leaving with code not yet put into the page asks first', async ({ page, themeClass }) => {
	await openStored(page, themeClass, oneParagraph)
	await expect(page.locator('.tiptap.page-document p').first()).toHaveText('A paragraph.')
	await page.getByRole('button', { name: 'Code view' }).click()
	await page.locator('.tiptap.page-document:visible').click()
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type('<p>From the code.</p>')
	await expect(saysUnsaved(page)).toBeVisible()
	await pressExit(page)
	await expect(leaveQuestion(page)).toBeVisible()
})

// A new page's name is kept only by its first Save, so a name typed and nothing else is an edit
// too: leaving dropped it without asking.
test('leaving a new page with only its name typed asks first', async ({ page, themeClass }) => {
	await openStored(page, themeClass, oneParagraph)
	const name = bars(page).getByRole('textbox')
	const question = leaveQuestion(page)
	// Opened from a page outside the editor, for Exit to go back to.
	await moveTo(page, '/examples/code-page')
	await moveTo(page, '/editor')
	await expect(name).toHaveValue('')
	await pressExit(page)
	await expect(page, 'nothing typed').toHaveURL(/\/examples\/code-page$/)
	await expect(question, 'nothing typed').toHaveCount(0)

	await moveTo(page, '/editor')
	await expect(name).toHaveValue('')
	await name.fill('Named')
	await name.press('Enter')
	await pressExit(page)
	await expect(question).toBeVisible()
	await question.getByRole('button', { name: 'Cancel' }).click()
	await expect(page).toHaveURL(/\/editor$/)
	await expect(name).toHaveValue('Named')
	expect(await closingAsks(page), 'closing the tab').toBe(true)
})

// Only edits Save would keep are asked about: none for a page as it opened, undone back to it, or
// saved (what's typed while it saves isn't), and none for a visitor, who can't save.
test('leaving asks only about edits Save would keep', async ({ page, themeClass }) => {
	const leavesFreely = async (why: string) => {
		await expect(saysUnsaved(page), why).toHaveCount(0)
		await pressExit(page)
		await expect(page, why).not.toHaveURL(/\/editor/)
		await expect(leaveQuestion(page), why).toHaveCount(0)
	}
	const text = page.locator('.tiptap.page-document p').first()
	await openStored(page, themeClass, oneParagraph)
	await expect(text).toHaveText('A paragraph.')
	await leavesFreely('as it opened')

	await moveTo(page, '/editor/stored')
	await expect(text).toHaveText('A paragraph.')
	await typeAtEnd(page, 'x')
	await expect(text).toHaveText('A paragraph.x')
	await expect(saysUnsaved(page), 'typed').toBeVisible()
	await page.keyboard.press('ControlOrMeta+z')
	await expect(text).toHaveText('A paragraph.')
	await leavesFreely('undone back')

	await moveTo(page, '/editor/stored')
	await expect(text).toHaveText('A paragraph.')
	await page.route(
		(url) => url.pathname.includes('adminPages.save'),
		(route) => route.fulfill({ json: [{ result: { data: { json: { version: 2 } } } }] }),
	)
	await typeAtEnd(page, ' Typed.')
	await expect(text).toHaveText('A paragraph. Typed.')
	await expect(saysUnsaved(page), 'typed again').toBeVisible()
	await pressSave(page)
	await expect(saysSaved(page)).toBeVisible()
	await leavesFreely('saved')

	// A new page moves to its own address when it's first saved: that's not leaving it, even with
	// more typed while it saved, which stays unsaved.
	let finishSave!: () => void
	const saveHeld = new Promise<void>((resolve) => (finishSave = resolve))
	await page.route(
		(url) => url.pathname.includes('adminPages.create'),
		async (route) => {
			await saveHeld
			await route.fulfill({
				json: [{ result: { data: { json: { pageId: 2, slug: 'new-page', version: 1 } } } }],
			})
		},
	)
	await moveTo(page, '/editor')
	await typeAtEnd(page, 'A new page.')
	await expect(text).toHaveText('A new page.')
	// Nor is a place on the same page.
	await moveTo(page, '/editor#further')
	await expect(leaveQuestion(page), 'a place on the page').toHaveCount(0)
	await expect(text).toHaveText('A new page.')
	await pressSave(page)
	await page.getByRole('textbox', { name: 'Page name' }).fill('New page')
	await page.getByRole('button', { name: 'Submit' }).click()
	await typeAtEnd(page, ' More.')
	finishSave()
	await expect(page).toHaveURL(/\/editor\/new-page$/)
	await expect(leaveQuestion(page), 'given its address').toHaveCount(0)
	await expect(text).toHaveText('A new page. More.')
	await expect(saysUnsaved(page), 'typed while it saved').toBeVisible()
	// A link out: Exit would go back to the place on the page moved to above.
	await moveTo(page, '/examples/code-page')
	await expect(leaveQuestion(page), 'typed while it saved').toBeVisible()
	await leaveQuestion(page).getByRole('button', { name: 'Leave' }).click()
	await expect(page).toHaveURL(/\/examples\/code-page$/)

	// A visitor, signed out, on the demo.
	await page.unrouteAll()
	await steadyRequests(page)
	const demo = page.locator('.tiptap.page-document').first()
	await page.goto('/editor?seed=true')
	await typeAtEnd(page, 'Typed by a visitor.')
	await expect(demo).toContainText('Typed by a visitor.')
	await leavesFreely('a visitor')
	await moveTo(page, '/editor?seed=true')
	await typeAtEnd(page, 'Typed by a visitor.')
	await expect(demo).toContainText('Typed by a visitor.')
	expect(await closingAsks(page), 'a visitor closing the tab').toBe(false)
})

// An admin whose sign-in has ended counts as signed out, as here once the server refuses a save
// for it, yet can sign in again and save.
test('an admin whose sign-in has ended is still asked before leaving', async ({
	page,
	themeClass,
}) => {
	await openStored(page, themeClass, oneParagraph)
	const text = page.locator('.tiptap.page-document p').first()
	await expect(text).toHaveText('A paragraph.')
	await page.route(
		(url) => url.pathname.includes('adminPages.save'),
		(route) =>
			route.fulfill({
				status: 401,
				json: [new Refusal('UNAUTHORIZED', 'Not signed in').answer],
			}),
	)
	await typeAtEnd(page, ' Typed.')
	await expect(text).toHaveText('A paragraph. Typed.')
	await pressSave(page)
	await expect(page.getByText('Not signed in')).toBeVisible()
	const question = leaveQuestion(page)
	await pressExit(page)
	await question.getByRole('button', { name: 'Leave' }).click()
	await expect(page).not.toHaveURL(/\/editor/)

	// And on a page opened after.
	await moveTo(page, '/editor')
	await typeAtEnd(page, 'A new page.')
	await expect(text).toHaveText('A new page.')
	await pressExit(page)
	await expect(question, 'a page opened after').toBeVisible()
	await question.getByRole('button', { name: 'Cancel' }).click()
	expect(await closingAsks(page), 'closing the tab').toBe(true)
})

// Exit opens the page the editor was opened from in this tab, as a link does; opened any other
// way, it goes home. Pressed twice before the first move lands, it's still one move: Back after it
// returns to the editor.
test('Exit goes back to the page the editor was opened from, or home', async ({
	page,
	themeClass,
}) => {
	const text = page.locator('.tiptap.page-document p').first()
	await openStored(page, themeClass, oneParagraph)
	await expect(text).toHaveText('A paragraph.')
	await pressExit(page)
	await expect(page, 'opened directly: home').toHaveURL((url) => url.pathname === '/')

	await moveTo(page, '/examples/code-page')
	await moveTo(page, '/editor/stored')
	await expect(text).toHaveText('A paragraph.')
	await pressExit(page)
	await expect(page, 'the page it was opened from').toHaveURL(/\/examples\/code-page$/)

	await moveTo(page, '/editor/stored')
	await expect(text).toHaveText('A paragraph.')
	await page
		.getByRole('button', { name: 'Exit' })
		.evaluate((exit: HTMLElement) => [exit.click(), exit.click()])
	await expect(page, 'pressed twice').toHaveURL(/\/examples\/code-page$/)
	await page.goBack()
	await expect(page, 'one move: Back returns to the editor').toHaveURL(/\/editor\/stored$/)
})

// Save says how the page stands, in words: "Save" with edits to keep, "Saving…" while it saves
// (not while a new page's name is asked), "Saved" once it has, with no message as well; "Save" on
// a page never saved. Only whoever could save sees it: a visitor's press asked a name, then failed.
test('Save says whether the page is saved, and only whoever could save sees it', async ({
	page,
	themeClass,
}) => {
	const text = page.locator('.tiptap.page-document p').first()
	const saving = bars(page).getByRole('button', { name: 'Saving…' })
	await openStored(page, themeClass, oneParagraph)
	await expect(text).toHaveText('A paragraph.')
	await expect(saysSaved(page), 'as it opened').toBeVisible()
	const finishSave = await holdReplies(page, 'adminPages.save', { version: 2 })
	await typeAtEnd(page, ' Typed.')
	await expect(saysUnsaved(page), 'typed').toBeVisible()
	await pressSave(page)
	await expect(saving).toBeVisible()
	finishSave()
	await expect(saysSaved(page), 'saved').toBeVisible()
	await expect(messages(page).getByText('Saved'), 'nothing else said').toHaveCount(0)

	await moveTo(page, '/editor')
	await expect(saysUnsaved(page), 'a page never saved').toBeVisible()
	await pressSave(page)
	const name = page.getByRole('textbox', { name: 'Page name' })
	await expect(name).toBeVisible()
	await expect(saving, 'while its name is asked').toHaveCount(0)
	await name.press('Escape')
	await expect(name).toBeHidden()
	await expect(saysUnsaved(page), 'not named, not saved').toBeVisible()

	// A visitor, signed out, on the demo.
	await page.unrouteAll()
	await steadyRequests(page)
	await page.goto('/editor?seed=true')
	await expect(page.locator('.tiptap.page-document').first()).toBeVisible()
	await expect(bars(page).getByRole('button', { name: /^Sav/ }), 'a visitor').toHaveCount(0)
})

// Changes not yet saved show as a badge on the page's name; Save looks the same either way (a
// loud one is an idea: T-127, "A loud Save again"). The name box is as wide as the name, with the
// badge after it, and a name longer than the room is cut short.
test("a badge on the name says there are changes not yet saved, and Save's look doesn't change", async ({
	page,
	themeClass,
}) => {
	await openStored(page, themeClass, oneParagraph)
	await page.setViewportSize({ width: 1280, height: 700 })
	await expect(page.locator('.tiptap.page-document p').first()).toHaveText('A paragraph.')
	const name = bars(page).getByRole('textbox')
	const save = bars(page).getByRole('button', { name: /^Save/ })
	const mark = bars(page).locator('.sf-badge')
	const saveLook = async () => [
		await css(save, 'background-color'),
		await css(save, 'color'),
		await css(save, 'border-color'),
	]
	await expect(saysSaved(page)).toBeVisible()
	await expect(mark, 'as it opened').toHaveCount(0)
	const savedLook = await saveLook()

	await typeAtEnd(page, ' Typed.')
	await expect(saysUnsaved(page)).toBeVisible()
	await expect(mark, 'typed').toBeVisible()
	await settle(page)
	expect(await css(mark, 'background-color'), "the mark as quiet as the name's words").toBe(
		await css(name, 'color'),
	)
	expect(await saveLook(), "Save's look with changes").toEqual(savedLook)
	// The name's width changes as its font loads (4px for "Stored"), so it's measured after.
	await fontLoaded(name)
	const nameBox = await box(name)
	expect(
		(await box(save)).left - nameBox.right,
		'the name box as wide as the name',
	).toBeGreaterThan(200)

	// A name longer than the room: cut short before Save, with the badge still in the row.
	await page.setViewportSize({ width: 390, height: 700 })
	await name.click()
	await page.keyboard.type(' and a long name that goes on past the room')
	await settle(page)
	expect(await name.evaluate((el) => el.scrollWidth > el.clientWidth), 'cut short').toBe(true)
	expect((await box(mark)).right, 'the mark before Save').toBeLessThanOrEqual(
		(await box(save)).left,
	)
	await name.press('Escape')

	const finishSave = await holdReplies(page, 'adminPages.save', { version: 2 })
	finishSave()
	await pressSave(page)
	await expect(saysSaved(page)).toBeVisible()
	await expect(mark, 'saved').toHaveCount(0)
})

// An untitled page's name box, holding nothing, is as wide as it is holding its hint's text, and
// stays so, the bar as tall, clicked, emptied, holding only a space and left.
test("an untitled page's name box keeps its size when clicked or emptied", async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await page.goto('/editor')
	await useTheme(page, themeClass)
	const name = bars(page).getByRole('textbox')
	await fontLoaded(name)
	const size = async () => [(await box(name)).width, (await box(bars(page))).height]
	const untitled = await size()

	await name.click()
	expect(await size(), 'clicked').toEqual(untitled)
	const hint = (await name.getAttribute('placeholder')) ?? ''
	for (const [why, words] of [
		['holding its hint', hint],
		['emptied', ''],
		['a space', ' '],
	] as const) {
		await name.fill(words)
		expect(await size(), why).toEqual(untitled)
	}
	await name.press('Escape')
	expect(await size(), 'left').toEqual(untitled)
})

// A named page's name box, emptied, hints at its name, which leaving it empty keeps, and stays as
// wide as with it.
test("a named page's name box, emptied, shows the name it keeps", async ({ page, themeClass }) => {
	await openStored(page, themeClass, oneParagraph)
	const name = bars(page).getByRole('textbox')
	await expect(name).toHaveValue('Stored')
	await fontLoaded(name)
	const named = (await box(name)).width

	await name.click()
	await name.fill('')
	await expect(name).toHaveAttribute('placeholder', 'Stored')
	expect((await box(name)).width, 'as wide').toBe(named)
	await name.blur()
	await expect(name).toHaveValue('Stored')
})

// The name box reads as a title at rest. Under the pointer it takes a tint of its text's colour
// (the theme's first alpha step); typed in, a stronger one (its second), so both go towards
// the text and it shows on any surface, the page's own included; full text, no edge, as it's
// contained, and no focus ring, also with the pointer over it (owner, 2026-11-28).
test('the name box takes a tint of its text under the pointer and a stronger one typed in', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await page.goto('/editor')
	await useTheme(page, themeClass)
	const name = bars(page).getByRole('textbox')
	const done = () => name.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
	// Its background and text as the browser paints them (red, green, blue, alpha 0-1), and
	// the theme's alpha step it should take.
	const look = (step: number) =>
		name.evaluate((el, step) => {
			const canvas = document.createElement('canvas')
			canvas.width = canvas.height = 1
			const ctx = canvas.getContext('2d', { willReadFrequently: true })!
			const paint = (color: string) => {
				ctx.clearRect(0, 0, 1, 1)
				ctx.fillStyle = color
				ctx.fillRect(0, 0, 1, 1)
				const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
				return { rgb: [r!, g!, b!], alpha: a! / 255 }
			}
			const style = getComputedStyle(el)
			return {
				background: paint(style.backgroundColor),
				words: paint(style.color),
				step: Number(style.getPropertyValue(`--sf-alpha-${step}`)),
			}
		}, step)
	const tintOfWords = async (why: string, step: number) => {
		const { background, words, step: alpha } = await look(step)
		expect(words.alpha, `${why}: full words`).toBe(1)
		// A colour with an alpha is kept in 8 bits already weakened, so its colour reads back to
		// within half a step over its alpha (5 at 10%).
		const within = Math.ceil(0.5 / alpha) + 1
		for (const [i, channel] of background.rgb.entries())
			expect(
				Math.abs(channel - words.rgb[i]!),
				`${why}: the words' colour`,
			).toBeLessThanOrEqual(within)
		expect(background.alpha, `${why}: the theme's step ${step}`).toBeCloseTo(alpha, 1)
	}
	const transparent = 'rgba(0, 0, 0, 0)'
	expect(inRgb(await css(name, 'background-color')), 'at rest').toBe(transparent)
	expect(inRgb(await css(name, 'border-color')), 'at rest').toBe(transparent)

	await name.hover()
	await done()
	await tintOfWords('the pointer over it', 1)

	await name.click()
	for (const why of ['typed in, the pointer over it', 'typed in']) {
		if (why === 'typed in') await page.mouse.move(600, 400)
		await done()
		await tintOfWords(why, 2)
		expect(inRgb(await css(name, 'border-color')), `${why}: no edge`).toBe(transparent)
		expect(inRgb(await css(name, 'outline-color')), `${why}: no ring`).toMatch(/, 0\)$/)
	}
	await name.press('Escape')
	await done()
	expect(inRgb(await css(name, 'background-color')), 'left').toBe(transparent)
})

// A field shows focus with its cursor, not the ring: a browser shows focus on a field clicked as
// well as tabbed to, so the ring would make a click look like Tab.
test('a field clicked into shows no focus ring', async ({ page, themeClass }) => {
	await openStored(page, themeClass, oneParagraph)
	await moveTo(page, '/editor')
	await pressSave(page)
	const name = page.getByRole('textbox', { name: 'Page name' })
	await name.click()
	await expect(name).toBeFocused()
	expect(await css(name, 'outline-color')).toMatch(/, 0\)$/)
})

// Cmd+S (Ctrl+S) saves as Save does, from the page and from the name box, whose name is kept
// first, so a new page named there isn't asked its name. Pressed again while a save is under way,
// it saves once: a new page would otherwise be made twice.
test('Cmd+S saves, as Save does, from the page and the name box', async ({ page, themeClass }) => {
	await openStored(page, themeClass, oneParagraph)
	await expect(page.locator('.tiptap.page-document p').first()).toHaveText('A paragraph.')
	let saves = 0
	let letThrough = (): void => undefined
	let held = Promise.resolve()
	await page.route(
		(url) => url.pathname.includes('adminPages.save'),
		async (route) => {
			saves++
			await held
			await route.fulfill({ json: [{ result: { data: { json: { version: saves + 1 } } } }] })
		},
	)
	const saveKeys = 'ControlOrMeta+s'

	await typeAtEnd(page, ' Typed.')
	await expect(saysUnsaved(page)).toBeVisible()
	await page.keyboard.press(saveKeys)
	await expect(saysSaved(page), 'from the page').toBeVisible()
	expect(saves).toBe(1)

	held = new Promise((resolve) => (letThrough = resolve))
	await typeAtEnd(page, ' More.')
	await page.keyboard.press(saveKeys)
	await expect(bars(page).getByRole('button', { name: 'Saving…' })).toBeVisible()
	await page.keyboard.press(saveKeys)
	letThrough()
	await expect(saysSaved(page), 'pressed twice').toBeVisible()
	expect(saves, 'pressed twice, saved once').toBe(2)

	let madeName: string | null = null
	await page.route(
		(url) => url.pathname.includes('adminPages.create'),
		(route) => {
			madeName = route.request().postDataJSON()[0].json.name
			return route.fulfill({
				json: [{ result: { data: { json: { pageId: 2, slug: 'keyed', version: 1 } } } }],
			})
		},
	)
	await moveTo(page, '/editor')
	await typeAtEnd(page, 'A new page.')
	const name = bars(page).getByRole('textbox')
	await name.click()
	await name.fill('Keyed')
	await name.press(saveKeys)
	await expect(page).toHaveURL(/\/editor\/keyed$/)
	expect(madeName, 'named in the name box').toBe('Keyed')
	await expect(page.getByRole('textbox', { name: 'Page name' }), 'not asked').toHaveCount(0)
})

/** Answer API calls to `call` with `data`, each once the function returned is called. */
async function holdReplies(page: Page, call: string, data: unknown) {
	let finish!: () => void
	const held = new Promise<void>((resolve) => (finish = resolve))
	await page.route(
		(url) => url.pathname.includes(call),
		async (route) => {
			await held
			await route.fulfill({ json: [{ result: { data: { json: data } } }] })
		},
	)
	return finish
}

// A Back or Forward while leaving waits or asks is refused at once and held, so the address stays
// on the page shown and Back again points where Back did. Leave goes where the last pointed, the
// same steps through the history. Overtaken moves left the address on another page.
test('Back and Forward while leaving asks keep the address on the page shown', async ({
	page,
	themeClass,
}) => {
	await openStored(page, themeClass, oneParagraph)
	await moveTo(page, '/examples/code-page')
	await moveTo(page, '/')
	await moveTo(page, '/editor/stored')
	// A page after it, for Forward.
	await moveTo(page, '/examples/code-page')
	await page.goBack()
	const question = leaveQuestion(page)
	const text = page.locator('.tiptap.page-document p').first()
	await expect(text).toHaveText('A paragraph.')
	await typeAtEnd(page, ' Typed.')
	await expect(text).toHaveText('A paragraph. Typed.')
	const onThePage = async (why: string, shown = 'A paragraph. Typed.') => {
		await settle(page)
		await expect(page, why).toHaveURL(/\/editor\/stored$/)
		await expect(text, why).toHaveText(shown)
	}

	await page.goBack()
	await expect(question).toBeVisible()
	await onThePage('Back, asked')
	await page.goBack()
	await onThePage('Back twice, asked')
	await question.getByRole('button', { name: 'Cancel' }).click()
	await onThePage('Back twice, then Cancel')

	// While a save is under way, with more typed meanwhile: asked once it has saved.
	const finishSave = await holdReplies(page, 'adminPages.save', { version: 2 })
	await pressSave(page)
	await typeAtEnd(page, ' More.')
	const more = 'A paragraph. Typed. More.'
	await expect(text).toHaveText(more)
	await page.goBack()
	await onThePage('Back while it saves', more)
	await page.goBack()
	await onThePage('Back twice while it saves', more)
	await page.goForward()
	await onThePage('then Forward', more)
	finishSave()
	await expect(question).toBeVisible()
	await onThePage('saved, asked', more)
	await question.getByRole('button', { name: 'Cancel' }).click()
	await onThePage('saved, then Cancel', more)

	await page.goBack()
	await expect(question).toBeVisible()
	await onThePage('Back, asked', more)
	await page.goForward()
	await onThePage('then Forward', more)
	await question.getByRole('button', { name: 'Leave' }).click()
	await expect(page.locator('main h1'), 'Back, Forward, then Leave').toHaveText('A page in code')
	await expect(page).toHaveURL(/\/examples\/code-page$/)

	await page.goBack()
	await expect(text).toHaveText('A paragraph.')
	await typeAtEnd(page, ' Typed.')
	await expect(text).toHaveText('A paragraph. Typed.')
	await page.goBack()
	await expect(question).toBeVisible()
	await onThePage('Back, asked')
	await page.goBack()
	await onThePage('Back twice, asked')
	await question.getByRole('button', { name: 'Leave' }).click()
	await expect(page, 'Back twice, then Leave: one page back').toHaveURL(/:\d+\/$/)
	await page.goForward()
	await expect(text, 'the history as it was').toHaveText('A paragraph.')
	await expect(page).toHaveURL(/\/editor\/stored$/)
	await page.goForward()
	await expect(page.locator('main h1')).toHaveText('A page in code')
})

// A `#` typed in the address bar, or a link to one on a page (a bare `#` too), adds an entry to
// the history; a link to the `#` already shown doesn't. A jump back over them while leaving asks
// (Back held, an older page picked) keeps the address on the page shown, and Leave goes to the
// page picked. vue-router numbers an added entry as the one before it, so both steps fell short;
// client/src/router/numberedWebHistory.ts numbers it after.
test('a jump back over a # typed in the address bar keeps the address on the page shown', async ({
	page,
	themeClass,
}) => {
	await openStored(page, themeClass, oneParagraph)
	await moveTo(page, '/examples/code-page')
	// Links on the page: to the top, a bare `#`, and to the `#` shown once typed.
	await page.evaluate(() => {
		for (const [href, name] of [
			['#', 'Top'],
			['#further', 'Further'],
		] as const) {
			const link = document.createElement('a')
			link.href = href
			link.textContent = name
			document.querySelector('main')?.append(link)
		}
	})
	await page.getByRole('link', { name: 'Top' }).click()
	await page.goto('/examples/code-page#further')
	await page.getByRole('link', { name: 'Further' }).click()
	await moveTo(page, '/editor/stored')
	const question = leaveQuestion(page)
	const text = page.locator('.tiptap.page-document p').first()
	await expect(text).toHaveText('A paragraph.')
	await typeAtEnd(page, ' Typed.')
	await expect(text).toHaveText('A paragraph. Typed.')

	await page.evaluate(() => history.go(-3))
	await expect(question).toBeVisible()
	await settle(page)
	await expect(page, 'a jump of three back, asked').toHaveURL(/\/editor\/stored$/)
	await expect(text).toHaveText('A paragraph. Typed.')
	await question.getByRole('button', { name: 'Leave' }).click()
	await expect(page.locator('main h1')).toHaveText('A page in code')
	await expect(page, 'then Leave: the page picked').toHaveURL(/\/examples\/code-page$/)
	await page.goForward()
	await page.goForward()
	await expect(page, 'the history as it was').toHaveURL(/\/examples\/code-page#further$/)
	await page.goForward()
	await expect(text).toHaveText('A paragraph.')
	await expect(page).toHaveURL(/\/editor\/stored$/)
})

/** A stored page of sixty paragraphs, long enough to scroll, after what's `before` them. */
const longPage = (slug: string, name: string, before: unknown[] = []) =>
	storedPage(slug, name, [
		...before,
		...Array.from({ length: 60 }, (_, at) => ({
			type: 'paragraph',
			content: [{ type: 'text', text: `Paragraph ${at + 1}.` }],
		})),
	])
const picture = { type: 'image', attrs: { src: 'https://placehold.co/800x600' } }

const scrolled = (page: Page) => page.evaluate(() => Math.round(scrollY))
async function scrollPageTo(page: Page, top: number) {
	await page.evaluate((top) => window.scrollTo(0, top), top)
	await settle(page)
}
/** Holds each request to `url` for `late.ms` before it's answered as usual. */
async function holdRequests(page: Page, url: string, late: { ms: number }) {
	await page.route(url, async (route) => {
		await new Promise((resolve) => setTimeout(resolve, late.ms))
		await route.fallback()
	})
}

// ProseMirror copied what was selected before, not all of the page: the words, or the icon.
test('a page selected whole after a word or an icon in it is copied whole', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	const text = (text: string) => ({ type: 'text', text })
	const icon = (attrs: Json) => ({ type: 'icon', attrs })
	await fakeReplies(page, {
		'Pages.getBySlug': storedPage('stored', 'Stored', [
			{
				type: 'paragraph',
				content: [
					text('Press '),
					icon({ icon: 'settings', 'aria-label': 'Settings' }),
					text(' or '),
					icon({ icon: 'bolt', id: 'unnamed' }),
					text(' now'),
				],
			},
		]),
	})
	await page.goto('/stored')
	await useTheme(page, themeClass)
	for (const [first, select] of [
		['a word', () => page.getByText('Press').dblclick({ position: { x: 10, y: 10 } })],
		['an icon', () => page.locator('#unnamed').click()],
	] as const) {
		await select()
		await page.keyboard.press('ControlOrMeta+a')
		await page.keyboard.press('ControlOrMeta+c')
		await page.evaluate(() => {
			const field = document.createElement('textarea')
			field.id = 'pasted'
			document.body.append(field)
			field.focus()
		})
		await page.keyboard.press('ControlOrMeta+v')
		await expect.soft(page.locator('#pasted'), first).toHaveValue(/Press [^]* or [^]* now/)
		await page.locator('#pasted').evaluate((field) => field.remove())
	}
})

// ProseMirror ends such a line with a line break of its own, for the cursor: here it was one more of
// the row's items, and took a gap. One that makes an empty line, or a new last line, is still drawn.
test("a right-aligned row that ends with an icon or a tag reaches its line's edge", async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	const row = (id: string, content: Json[]) => ({
		type: 'paragraph',
		attrs: { id, class: 'sl-cluster sl-align-x-end sf-gap-lg' },
		content,
	})
	const text = (text: string) => ({ type: 'text', text })
	await fakeReplies(page, {
		'Pages.getBySlug': storedPage('stored', 'Stored', [
			row('ends-in-icon', [
				text('Home '),
				{ type: 'icon', attrs: { icon: 'home', id: 'icon' } },
			]),
			row('ends-in-tag', [
				text('Coats '),
				{ type: 'span', attrs: { class: 'sf-tag', id: 'tag' }, content: [text('Sale')] },
			]),
			row('one-line', [text('One')]),
			row('empty', []),
			row('new-line', [text('One'), { type: 'hardBreak' }]),
		]),
	})
	await page.goto('/stored')
	await useTheme(page, themeClass)
	const line = (id: string) => box(page.locator(`#${id}`))
	for (const end of ['icon', 'tag'])
		expect
			.soft((await line(end)).right, end)
			.toBeCloseTo((await line(`ends-in-${end}`)).right, 0)
	const { height } = await line('one-line')
	expect((await line('empty')).height).toBeCloseTo(height, 0)
	expect((await line('new-line')).height).toBeCloseTo(height * 2, 0)
})

// Each page keeps where it was scrolled while the tab is open, and goes back there however it's
// reached (Back, Forward, a link, a reload) when it can within a second; otherwise it stays at its
// top, and the reader scrolling first keeps it there. Back and Forward opened a page at the top:
// the browser put the place back before the page had arrived.
test("a page goes back where it was scrolled, or stays at its top when it can't", async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, { 'Pages.getBySlug': longPage('home', 'Home') })
	await page.goto('/')
	await useTheme(page, themeClass)
	await expect(page.getByText('Paragraph 60.')).toBeVisible()
	await scrollPageTo(page, 1000)

	await moveTo(page, '/other')
	await expect(page.getByText('Paragraph 60.')).toBeVisible()
	await settle(page)
	expect(await scrolled(page), 'a page not seen opens at its top').toBe(0)
	await scrollPageTo(page, 1500)
	await page.goBack()
	await expect.poll(() => scrolled(page), 'Back: home where it was left').toBe(1000)
	await page.goForward()
	await expect.poll(() => scrolled(page), 'Forward: the page where it was left').toBe(1500)

	// Three more pages left lower down, then a reload (which puts its page back too) so the next
	// visit to each fetches it again. Holding its requests across a reload instead makes Chrome
	// take the page down before it's left (measured), which no slow connection does.
	for (const slug of ['moment', 'late', 'scrolled']) {
		await moveTo(page, `/${slug}`)
		await expect(page.getByText('Paragraph 60.')).toBeVisible()
		await scrollPageTo(page, 1500)
	}
	await moveTo(page, '/')
	await expect.poll(() => scrolled(page), 'home where it was left').toBe(1000)
	await page.reload()
	await expect.poll(() => scrolled(page), 'a reload').toBe(1000)

	const late = { ms: 200 }
	await holdRequests(page, PUBLISHED_PAGE_ADDRESS, late)
	await moveTo(page, '/moment')
	await expect.poll(() => scrolled(page), 'its content a moment late').toBe(1500)
	late.ms = 1500
	await moveTo(page, '/late')
	await expect(page.getByText('Paragraph 60.')).toBeVisible()
	await settle(page)
	expect(await scrolled(page), 'its content too late: its top').toBe(0)
	late.ms = 500
	await moveTo(page, '/scrolled')
	await page.mouse.wheel(0, 100)
	await expect(page.getByText('Paragraph 60.')).toBeVisible()
	await page.waitForTimeout(1000)
	// Where the wheel took it: nowhere on a page too short yet, or down a little.
	expect(await scrolled(page), 'the reader scrolling first').toBeLessThanOrEqual(100)
})

// A page still loading a picture when it could reach its place stays at its top: the picture would
// push the place down. Back and Forward find its pictures in.
test('a page whose pictures are still loading stays at its top', async ({ page, themeClass }) => {
	await steadyRequests(page)
	await fakeReplies(page, { 'Pages.getBySlug': longPage('home', 'Home', [picture]) })
	await page.goto('/')
	await useTheme(page, themeClass)
	await expect(page.getByText('Paragraph 60.')).toBeVisible()
	await scrollPageTo(page, 1000)

	const late = { ms: 1500 }
	await holdRequests(page, 'https://placehold.co/**', late)
	await page.reload()
	await expect(page.getByText('Paragraph 60.')).toBeVisible()
	await page
		.locator('main img')
		.evaluate((img: HTMLImageElement) => img.decode().catch(() => undefined))
	await settle(page)
	expect(await scrolled(page), 'a reload, the picture still loading').toBe(0)
	await scrollPageTo(page, 1000)
	await moveTo(page, '/examples/code-page')
	await expect(page.locator('main h1')).toHaveText('A page in code')
	await page.goBack()
	await expect.poll(() => scrolled(page), 'Back: the picture in').toBe(1000)
})

// Changing the address without changing the page keeps the place: a page opened in a collection's
// sheet and closed (the query alone changes), and Save giving a new page its address.
test('opening a page in a sheet, and Save naming a new page, keep the place', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		...sheetCollection(
			Array.from({ length: 40 }, (_, at) => ({ slug: `listed-${at}`, name: `Listed ${at}` })),
		),
	})
	await page.goto('/c/test')
	await useTheme(page, themeClass)
	await expect(page.getByText('Listed 39')).toBeVisible()
	await scrollPageTo(page, 800)
	await moveTo(page, '/c/test?open=in-sheet')
	await expect(page.locator('.sheet').getByText('Shown to the end')).toBeVisible()
	await settle(page)
	expect(await scrolled(page), 'a page opened in the sheet').toBe(800)
	await page.getByRole('button', { name: 'Close' }).click()
	await expect(page.locator('.sheet')).toHaveCount(0)
	expect(await scrolled(page), 'and closed').toBe(800)

	await page.route(
		(url) => url.pathname.includes('adminPages.create'),
		(route) =>
			route.fulfill({
				json: [{ result: { data: { json: { pageId: 2, slug: 'named', version: 1 } } } }],
			}),
	)
	await moveTo(page, '/editor')
	await typeAtEnd(page, 'A new page.')
	// Long enough to scroll.
	await page.evaluate(() => {
		const more = { type: 'paragraph', content: [{ type: 'text', text: 'More.' }] }
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.commands.insertContent(Array(60).fill(more))
	})
	await settle(page)
	await scrollPageTo(page, 1000)
	await pressSave(page)
	await page.getByRole('textbox', { name: 'Page name' }).fill('Named')
	// The check's click brings Save into view, which can scroll a little: the place is taken as
	// Save names the page.
	const named = await scrolled(page)
	expect(named, 'down the page').toBeGreaterThan(900)
	await page.getByRole('button', { name: 'Submit' }).click()
	await expect(page).toHaveURL(/\/editor\/named$/)
	await settle(page)
	expect(await scrolled(page), 'Save gave the page its address').toBe(named)

	// A new page opens at its top, with the cursor in.
	await moveTo(page, '/examples/code-page')
	await expect(page.locator('main h1')).toHaveText('A page in code')
	await moveTo(page, '/editor')
	await expect(page.locator('.tiptap.page-document').first(), 'the next new page').toBeFocused()
	expect(await scrolled(page), 'at its top').toBe(0)
})

// In the editor the place is the cursor: a stored page opens where its cursor was last time, in
// this browser, its line just under the editor's top bar, and stays there as a picture a few lines
// above it arrives. A picture kept selected comes back as a cursor next to it. A page with none
// kept opens at its top, the cursor at its start, as the layout test cases always do.
test('the editor opens a stored page where its cursor was left', async ({ page, themeClass }) => {
	const warnings: string[] = []
	page.on('console', (message) => {
		if (message.type() === 'warning' || message.type() === 'error')
			warnings.push(message.text())
	})
	const content: unknown[] = Array.from({ length: 60 }, (_, at) => ({
		type: 'paragraph',
		content: [{ type: 'text', text: `Paragraph ${at + 1}.` }],
	}))
	// A picture at the top, and one between paragraphs 46 and 47.
	content.splice(46, 0, picture)
	await openStored(page, themeClass, {
		pageId: 1,
		...storedPage('stored', 'Stored', [picture, ...content]),
	})
	const editor = page.locator('.tiptap.page-document').first()
	await expect(editor, 'none kept: the cursor in').toBeFocused()
	expect(await scrolled(page), 'at its top').toBe(0)
	const line = page.locator('.tiptap.page-document p', { hasText: /^Paragraph 50\.$/ })
	const cursorIn = () =>
		page.evaluate(() => {
			const { $head } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
					.state.selection
			return $head.parent.inlineContent ? $head.parent.textContent : null
		})
	const lineTop = () => line.evaluate((el) => Math.round(el.getBoundingClientRect().top))
	const underTheBar = async () => {
		const bar = await page
			.locator('.editor-top-bar')
			.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))
		const top = await lineTop()
		return top >= bar && top < bar + 40
	}
	await line.click()
	// The editor takes a click's cursor a moment after it.
	await expect.poll(cursorIn).toBe('Paragraph 50.')

	await moveTo(page, '/examples/code-page')
	await expect(page.locator('main h1')).toHaveText('A page in code')
	await page.goBack()
	await expect(editor, 'Back').toBeFocused()
	expect(await cursorIn(), 'the cursor where it was left').toBe('Paragraph 50.')
	await expect.poll(underTheBar, 'its line just under the bar').toBe(true)
	// Where it opens is where the editor keeps a line clear of the bars: an arrow moves no page.
	const opened = await scrolled(page)
	await page.keyboard.press('ArrowLeft')
	await page.keyboard.press('ArrowRight')
	await settle(page)
	expect(await scrolled(page), 'an arrow after opening').toBe(opened)

	const late = { ms: 1000 }
	await holdRequests(page, 'https://placehold.co/**', late)
	// A slow connection: the last of the page's own styles arrives well after the app's code.
	await holdRequests(page, 'https://fonts.googleapis.com/**', { ms: 900 })
	await page.reload()
	await expect(editor, 'a reload').toBeFocused()
	expect(await cursorIn(), 'the cursor where it was left').toBe('Paragraph 50.')
	await expect.poll(underTheBar, 'its line just under the bar').toBe(true)
	// The bar is a little taller in its own font, which can arrive later.
	await fontLoaded(page.locator('.editor-top-bar'))
	await settle(page)
	const before = await lineTop()
	await page
		.locator('.tiptap.page-document img')
		.evaluateAll((pictures: HTMLImageElement[]) =>
			Promise.all(pictures.map((picture) => picture.decode().catch(() => undefined))),
		)
	await settle(page)
	expect(await lineTop(), 'still, once the pictures above it are in').toBe(before)

	await page.locator('.tiptap.page-document img').nth(1).click()
	await expect
		.poll(() =>
			page.evaluate(
				() =>
					(
						document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
							.editor!.state.selection as {
							node?: { type: { name: string } }
						}
					).node?.type.name,
			),
		)
		.toBe('image')
	await moveTo(page, '/examples/code-page')
	await expect(page.locator('main h1')).toHaveText('A page in code')
	await page.goBack()
	await expect(editor, 'Back').toBeFocused()
	expect(await cursorIn(), 'a picture kept selected: a cursor next to it').toBe('Paragraph 47.')

	await moveTo(page, '/editor?seed=tests')
	await page.locator('#align-cluster-x-end-last').waitFor({ state: 'attached' })
	await page.locator('.tiptap.page-document p').nth(40).click()
	await moveTo(page, '/examples/code-page')
	await expect(page.locator('main h1')).toHaveText('A page in code')
	await page.goBack()
	await page.locator('#align-cluster-x-end-last').waitFor({ state: 'attached' })
	await expect(editor, 'the layout test cases: the cursor in').toBeFocused()
	await settle(page)
	expect(await scrolled(page), 'at their top').toBe(0)
	expect(
		warnings.filter((warning) => warning.includes('TextSelection')),
		'no cursor where none can be',
	).toEqual([])
})

// Leaving while a save is under way, its name question included, waits for it, then asks only
// if something is still unsaved. A new page's first save shows its address at once: the move
// waiting is held, refused, so the address can't take its place.
test('leaving while a save is under way waits for it', async ({ page, themeClass }) => {
	// A link out, as the site nav's are.
	const about = { click: () => moveTo(page, '/examples/code-page') }
	const question = leaveQuestion(page)
	const text = page.locator('.tiptap.page-document p').first()
	const name = page.getByRole('textbox', { name: 'Page name' })
	const hold = (call: string, data: unknown) => holdReplies(page, call, data)
	let creates = 0
	page.on('request', (request) => {
		if (request.url().includes('adminPages.create')) creates++
	})

	// A stored page. A move to a place on the page, newer than the move waiting, drops it: nothing
	// is asked, though more was typed while it saved.
	await openStored(page, themeClass, oneParagraph)
	await expect(text).toHaveText('A paragraph.')
	let finishSave = await hold('adminPages.save', { version: 2 })
	await typeAtEnd(page, ' Typed.')
	await expect(text).toHaveText('A paragraph. Typed.')
	await pressSave(page)
	await typeAtEnd(page, ' More.')
	await expect(text).toHaveText('A paragraph. Typed. More.')
	await about.click()
	await moveTo(page, '/editor/stored#further')
	finishSave()
	// Saved, not failed: Saving… goes with nothing said, and More, typed meanwhile, is unsaved.
	await expect(bars(page).getByRole('button', { name: 'Saving…' })).toHaveCount(0)
	await expect(page.getByRole('alert')).toHaveCount(0)
	await expect(saysUnsaved(page), 'more typed meanwhile').toBeVisible()
	await settle(page)
	await expect(question, 'overtaken').toHaveCount(0)
	await expect(page).toHaveURL(/\/editor\/stored#further$/)
	// The same while it asks: the question goes.
	await about.click()
	await expect(question).toBeVisible()
	await page.goBack()
	await expect(question, 'a place on the page').toHaveCount(0)
	await expect(page).toHaveURL(/\/editor\/stored$/)
	await expect(text).toHaveText('A paragraph. Typed. More.')

	// Nothing is asked while it saves, nor once it has.
	finishSave = await hold('adminPages.save', { version: 2 })
	await pressSave(page)
	await about.click()
	await settle(page)
	await expect(question, 'while it saves').toHaveCount(0)
	await expect(page).toHaveURL(/\/editor\/stored$/)
	finishSave()
	await expect(page).toHaveURL(/\/examples\/code-page$/)
	await expect(question, 'once saved').toHaveCount(0)

	// A new page with nothing typed, Back while its name is asked for: the save alone holds the
	// move, so that question stays, on the page, and once the page is named and saved it leaves
	// without another.
	finishSave = await hold('adminPages.create', { pageId: 2, slug: 'new-page', version: 1 })
	await moveTo(page, '/editor')
	await pressSave(page)
	await expect(name).toBeVisible()
	await page.goBack()
	await settle(page)
	await expect(name, 'still asked for').toBeVisible()
	await expect(page).toHaveURL(/\/editor$/)
	await name.fill('New page')
	await page.getByRole('button', { name: 'Submit' }).click()
	await settle(page)
	await expect(question, 'while it saves').toHaveCount(0)
	finishSave()
	await expect(page).toHaveURL(/\/examples\/code-page$/)
	await expect(question, 'once saved').toHaveCount(0)
	expect(creates, 'saved').toBe(1)

	// A new page, a link while its first save is under way, more typed meanwhile: asked once it
	// has saved, its address shown by then.
	finishSave = await hold('adminPages.create', { pageId: 3, slug: 'another-page', version: 1 })
	await moveTo(page, '/editor')
	await typeAtEnd(page, 'Another page.')
	await expect(text).toHaveText('Another page.')
	await pressSave(page)
	await name.fill('Another page')
	await page.getByRole('button', { name: 'Submit' }).click()
	await typeAtEnd(page, ' More.')
	await expect(text).toHaveText('Another page. More.')
	await about.click()
	await settle(page)
	await expect(question, 'while it saves').toHaveCount(0)
	finishSave()
	await expect(question, 'more typed meanwhile').toBeVisible()
	await expect(page, 'its address').toHaveURL(/\/editor\/another-page$/)
	await question.getByRole('button', { name: 'Cancel' }).click()
	await settle(page)
	await expect(page).toHaveURL(/\/editor\/another-page$/)
	await expect(text).toHaveText('Another page. More.')
	await pressSave(page)
	await about.click()
	await expect(page).toHaveURL(/\/examples\/code-page$/)
	await expect(question).toHaveCount(0)

	// A link while a new page's first save is under way, nothing more to ask about: it leaves once
	// the page's address shows (leaving cancelled showing it), so Back finds the page.
	finishSave = await hold('adminPages.create', { pageId: 4, slug: 'linked-page', version: 1 })
	await moveTo(page, '/editor')
	await pressSave(page)
	await name.fill('Linked page')
	await page.getByRole('button', { name: 'Submit' }).click()
	await about.click()
	finishSave()
	await expect(page).toHaveURL(/\/examples\/code-page$/)
	await page.goBack()
	await expect(page, 'its address').toHaveURL(/\/editor\/linked-page$/)
})

// A call the server never answered never ended: Save stayed under way, a move away waited for it,
// and "Loading editor…" stayed up. After 30 seconds it fails as a call with no answer does.
test('a call the server never answers fails after 30 seconds', async ({ page, themeClass }) => {
	const text = page.locator('.tiptap.page-document p').first()
	const question = leaveQuestion(page)
	const noAnswer = page
		.getByRole('alert')
		.filter({ hasText: "Couldn't get an answer from the server. Please try again." })
	await page.clock.install()

	// Save says so and keeps the edits, and the move away that waited for it asks. The clock moves
	// on only once the call is sent.
	await openStored(page, themeClass, oneParagraph)
	await expect(text).toHaveText('A paragraph.')
	await never(page, 'adminPages.save')
	const saving = sent(page, 'adminPages.save')
	await typeAtEnd(page, ' Typed.')
	const pressed = await page.evaluate(() => Date.now())
	await pressSave(page)
	await saving
	await moveTo(page, '/examples/code-page')
	// Held at 29 seconds after the press, however long all that took: left running, it could pass the 30.
	await page.clock.pauseAt(pressed + 29_000)
	await expect(noAnswer, 'within 30 seconds').toHaveCount(0)
	await expect(question, 'within 30 seconds').toHaveCount(0)
	await page.clock.fastForward(2_000)
	await page.clock.resume()
	await expect(noAnswer).toBeVisible()
	await expect(text).toHaveText('A paragraph. Typed.')
	await expect(question).toBeVisible()
	await question.getByRole('button', { name: 'Leave' }).click()
	await expect(page).toHaveURL(/\/examples\/code-page$/)

	// A page that never arrives can't be loaded, and says why.
	await never(page, 'adminPages.getBySlug')
	const fetching = sent(page, 'adminPages.getBySlug')
	await moveTo(page, '/editor/stored')
	await fetching
	await page.clock.fastForward(31_000)
	await expect(page.getByText("This page couldn't be loaded.")).toBeVisible()
	await expect(noAnswer, 'why').toHaveCount(1)
})

// Reads were asked again three more times whatever went wrong: a collection whose read got no
// answer said so after about two and a quarter minutes. Only a dropped connection is asked again.
test('a read is asked again once if its connection dropped, and otherwise says so at once', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': null,
		'Tags.getBySlug': (address) =>
			address.includes('failing')
				? new Refusal('INTERNAL_SERVER_ERROR', 'Internal Server Error')
				: { tagId: 1, name: 'Branding', slug: 'branding', published: true },
		'Pages.listByCollection': [],
	})
	// The first read of the collection "dropped" loses its connection.
	let dropped = false
	await page.route(
		(url) => url.href.includes('Tags.getBySlug') && url.href.includes('dropped'),
		(route) => {
			if (dropped) return route.fallback()
			dropped = true
			return route.abort()
		},
	)
	await never(page, 'silent')
	const reads: string[] = []
	page.on('request', (request) => {
		if (request.url().includes('Tags.getBySlug')) reads.push(request.url())
	})
	const asked = (slug: string) => reads.filter((address) => address.includes(slug)).length
	const alert = (text: string) => page.getByRole('alert').filter({ hasText: text }).first()
	const noAnswer = alert("Couldn't get an answer from the server.")
	await page.clock.install()

	// A dropped connection: asked again, and the collection shows.
	await page.goto('/c/dropped')
	await useTheme(page, themeClass)
	await expect(page.getByRole('heading', { name: 'Branding' })).toBeVisible()
	expect(asked('dropped')).toBe(2)
	await expect(noAnswer).toHaveCount(0)

	// A server error says so at once, asked once.
	await moveTo(page, '/c/failing')
	await expect(alert('Something went wrong on our side.')).toBeVisible()
	expect(asked('failing')).toBe(1)

	// No answer says so after 30 seconds, asked once.
	const silent = sent(page, 'silent')
	await moveTo(page, '/c/silent')
	await silent
	await page.clock.fastForward(31_000)
	await expect(noAnswer).toBeVisible()
	expect(asked('silent')).toBe(1)
})

// A read that failed read as missing: a collection said it didn't exist, a page that it wasn't
// found, an admin list that it was empty, and the home page offered an admin a page named Home
// to make. A page that had loaded said it wasn't found when read again and that failed.
test("a read that fails says what couldn't be loaded, never that it isn't there", async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	let failing = true
	const failed = () => new Refusal('INTERNAL_SERVER_ERROR', 'Internal Server Error')
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'Pages.getBySlug': () => (failing ? failed() : oneParagraph),
		'Tags.getBySlug': (address) =>
			address.includes('failing')
				? failed()
				: { tagId: 1, name: 'A collection', slug: 'test', published: true },
		'Pages.listByCollection': failed,
		'adminPages.list': failed,
		'adminTags.list': failed,
		listTagAssignments: [],
	})
	const pageFailed = page.getByText("This page couldn't be loaded.")

	await page.goto('/')
	await useTheme(page, themeClass)
	await expect(pageFailed).toBeVisible()
	const messageSize = await css(pageFailed, 'font-size')
	await expect(page.getByText('Nothing here yet.')).toHaveCount(0)
	await expect(page.getByText('Create a page named')).toHaveCount(0)

	await moveTo(page, '/stored')
	await expect(pageFailed).toBeVisible()
	await expect(page.getByText('Page not found.')).toHaveCount(0)

	await moveTo(page, '/c/failing')
	await expect(page.getByText("This collection couldn't be loaded.")).toBeVisible()
	await expect(page.getByText('Page not found.')).toHaveCount(0)

	await moveTo(page, '/c/test?open=stored')
	await expect(page.locator('.sheet').getByText("This page couldn't be loaded.")).toBeVisible()
	await expect(page.getByText("Couldn't be loaded", { exact: true }).first()).toBeVisible()
	await expect(page.getByText('Coming Soon!')).toHaveCount(0)
	await expect(page.getByText('Page not found.')).toHaveCount(0)

	for (const [path, empty] of [
		['/admin/pages', 'No pages found.'],
		['/admin/collections', 'No tags yet.'],
	] as const) {
		await moveTo(page, path)
		const listFailed = page.getByText("This list couldn't be loaded.")
		await expect(listFailed).toBeVisible()
		await expect(page.getByText(empty)).toHaveCount(0)
		// Said at the size the site's other pages say a read failed.
		expect(await css(listFailed, 'font-size'), path).toBe(messageSize)
	}

	// A page that loaded stays when read again and that fails, the toast saying why.
	const wentWrong = page
		.getByRole('alert')
		.filter({ hasText: 'Something went wrong on our side.' })
	const failsAgain = async (action: () => Promise<unknown>) => {
		const before = await wentWrong.allTextContents()
		await action()
		await expect
			.poll(() => wentWrong.allTextContents(), 'the toast says why')
			.not.toEqual(before)
		await settle(page)
	}
	failing = false
	await moveTo(page, '/stored')
	await expect(page.getByText('A paragraph.')).toBeVisible()
	await moveTo(page, '/admin/pages')
	await expect(page.getByText("This list couldn't be loaded.")).toBeVisible()
	failing = true
	await failsAgain(() => moveTo(page, '/stored'))
	await expect(page.getByText('A paragraph.')).toBeVisible()
	await expect(pageFailed).toHaveCount(0)
	await expect(page.getByText('Page not found.')).toHaveCount(0)

	// The public copy, shown as sign-in lands, stays when the admin's read fails.
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'publicPages.getBySlug': storedPage('home', 'Home', [
			{ type: 'paragraph', content: [{ type: 'text', text: 'The public home.' }] },
		]),
		'adminPages.getBySlug': failed,
	})
	await failsAgain(async () => {
		await page.goto('/')
		await useTheme(page, themeClass)
	})
	await expect(page.getByRole('main').getByText('The public home.')).toBeVisible()
	await expect(pageFailed).toHaveCount(0)
})

// A sign-in check that failed was kept until a reload: every page that needs sign-in went home
// saying signing in isn't working, even once the server answered again.
test('a sign-in check that fails is asked again by the next page that needs it', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	let answers = false
	await fakeReplies(page, {
		'Pages.getBySlug': oneParagraph,
		'session.get': () =>
			answers
				? { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }
				: new Refusal(
						'TIMEOUT',
						"Your sign-in couldn't be checked just now. Please try again.",
					),
	})
	let checks = 0
	page.on('request', (request) => {
		if (request.url().includes('session.get')) checks++
	})
	const notWorking = page
		.getByRole('alert')
		.filter({ hasText: "Signing in isn't working right now." })

	// Answered, not only asked: a page opened meanwhile would wait for the same check.
	const answered = page.waitForResponse((response) => response.url().includes('session.get'))
	await page.goto('/')
	await useTheme(page, themeClass)
	await answered
	expect(checks, 'at startup').toBe(1)
	// The next page that needs it asks again; a failure still sends it home, saying so.
	await moveTo(page, '/editor/stored')
	await expect(notWorking).toBeVisible()
	expect(checks).toBe(2)
	await expect(page).toHaveURL(/\/$/)
	// Once the server answers, the page opens.
	answers = true
	await moveTo(page, '/editor/stored')
	await expect(page.locator('.tiptap.page-document p').first()).toHaveText('A paragraph.')
	expect(checks).toBe(3)
})

// A sign-in check whose connection dropped at startup was a failure: a signed-in admin saw the
// signed-out site until a page that needs sign-in was opened, or a reload.
test('a sign-in check whose connection dropped is asked again a second later', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'Pages.getBySlug': oneParagraph,
	})
	let dropped = false
	await page.route(
		(url) => url.href.includes('session.get'),
		(route) => {
			if (dropped) return route.fallback()
			dropped = true
			return route.abort()
		},
	)
	let checks = 0
	page.on('request', (request) => {
		if (request.url().includes('session.get')) checks++
	})

	await page.goto('/editor/stored')
	await useTheme(page, themeClass)
	await expect(page.locator('.tiptap.page-document p').first()).toHaveText('A paragraph.')
	expect(checks).toBe(2)
	await expect(
		page.getByRole('alert').filter({ hasText: "Signing in isn't working" }),
	).toHaveCount(0)
})

// A change the server refuses on the admin pages says why, in the words errors.ts gives each kind,
// and the list reloads to show what the server has (a row deleted elsewhere goes). With no answer
// it doesn't: a reload would get none either, and say so again.
test('a change the server refuses on the admin pages says why, and the list reloads', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminTags.list': [{ tagId: 1, name: 'News', slug: 'news', published: true, pageCount: 0 }],
	})
	const refusal =
		(status: number, code: string, message: string, zodError: Json = null) =>
		(route: Route) =>
			route.fulfill({ status, json: [new Refusal(code, message, zodError).answer] })
	let answer = (_route: Route): Promise<void> => Promise.resolve()
	await page.route(
		(url) => url.pathname.includes('adminTags.update'),
		(route) => answer(route),
	)
	let reloads = 0
	page.on('request', (request) => {
		if (request.url().includes('adminTags.list')) reloads++
	})
	await page.goto('/admin/collections')
	await useTheme(page, themeClass)

	// Each: the action, what's typed, the answer, what the toast says, and whether the list reloads.
	const cases: [string, string, string, (route: Route) => Promise<void>, string, boolean][] = [
		[
			'a refusal, in its words',
			'Change slug',
			'events',
			refusal(409, 'CONFLICT', 'That slug is already in use'),
			'That slug is already in use',
			true,
		],
		[
			'a refused input, by field',
			'Rename',
			'   ',
			refusal(400, 'BAD_REQUEST', '[…]', {
				formErrors: [],
				fieldErrors: { name: ['Too small: expected string to have >=1 characters'] },
			}),
			// Named as the page labels it.
			'Name: Too small: expected string to have >=1 characters',
			true,
		],
		[
			'a failure on the server',
			'Rename',
			'Renamed',
			refusal(500, 'INTERNAL_SERVER_ERROR', 'Internal Server Error'),
			'Something went wrong on our side. Please try again.',
			true,
		],
		[
			'no answer',
			'Rename',
			'Renamed',
			(route) => route.abort(),
			"Couldn't get an answer from the server. Please try again.",
			false,
		],
	]
	for (const [name, action, typed, reply, said, reloadsAfter] of cases) {
		answer = reply
		const reloadsBefore = reloads
		await page.getByRole('button', { name: 'Actions' }).click()
		await page.getByRole('button', { name: action }).locator('visible=true').click()
		await page.locator('dialog[open] input').fill(typed)
		await page.keyboard.press('Enter')
		const toast = page.getByRole('alert').filter({ hasText: said })
		await expect(toast, name).toBeVisible()
		if (reloadsAfter) {
			await expect
				.poll(() => reloads, `${name}: the list reloads`)
				.toBeGreaterThan(reloadsBefore)
		} else {
			// Time for a reload to have been asked for, had there been one.
			await page.waitForTimeout(500)
			expect(reloads, `${name}: no reload`).toBe(reloadsBefore)
		}
		// Out of the way of the next case.
		await toast.getByRole('button', { name: 'Dismiss' }).click()
	}
})

// The editor takes the keys as it opens, not a frame later: by then they could be in the name box,
// and the rest of the name went into the page. Frames are held back so it happens every time.
test('a name typed as the editor opens stays in the name box', async ({ page, themeClass }) => {
	await openStored(page, themeClass, oneParagraph)
	await moveTo(page, '/examples/code-page')
	await expect(page.locator('main h1')).toHaveText('A page in code')
	await page.evaluate(() => {
		const frame = window.requestAnimationFrame.bind(window)
		const held: FrameRequestCallback[] = []
		window.requestAnimationFrame = (callback) => held.push(callback)
		Object.assign(window, {
			letFrames: () => {
				window.requestAnimationFrame = frame
				held.forEach((callback) => frame(callback))
			},
		})
	})
	await moveTo(page, '/editor/stored')
	const text = page.locator('.tiptap.page-document').first()
	await expect(text, 'the editor takes the keys').toBeFocused()
	const name = bars(page).getByRole('textbox')
	await name.fill('Fir')
	await page.evaluate(() => (window as unknown as { letFrames: () => void }).letFrames())
	await settle(page)
	await page.keyboard.type('st')
	await expect(name).toHaveValue('First')
	await expect(text).toHaveText('A paragraph.')
})

// A new name shows in the editor at once; one the server refuses says why and goes back to the
// name the server has. It stayed; with a second rename sent before the first was refused, both
// refused, it went back to the first, which the server never had. The same refusal twice is one
// toast, counted.
test('a name the server refuses in the editor goes back to the one it has', async ({
	page,
	themeClass,
}) => {
	await openStored(page, themeClass, oneParagraph)
	// The first rename's answer waits until the second has been made. Made close together, the two
	// can go in one request, which gets an answer for each.
	let answer: (() => void) | undefined
	const answered = new Promise<void>((done) => (answer = done))
	await page.route(
		(url) => url.pathname.includes('adminPages.update'),
		async (route) => {
			await answered
			const calls = new URL(route.request().url()).pathname.split(',')
			await route.fulfill({
				status: 404,
				json: calls.map(() => new Refusal('NOT_FOUND', 'Page not found').answer),
			})
		},
	)
	const name = page.locator('.editor-top-bar input')
	await expect(name).toHaveValue('Stored')
	await name.fill('First')
	await name.press('Enter')
	await expect(name).toHaveValue('First')
	await name.fill('Second')
	await name.press('Enter')
	await expect(name).toHaveValue('Second')
	answer?.()
	const toast = page.getByRole('alert').filter({ hasText: 'Page not found' })
	await expect(toast).toContainText('×2')
	await expect(toast).toHaveCount(1)
	await expect(name).toHaveValue('Stored')
})

// A page made from a collection goes into it as it's made, in one write. Made first, a page whose
// collection then failed was left out of it for good: Save only updated it after. A save that
// fails stores nothing, so the next sends it all again.
test('a new page made from a collection is saved into it in one write', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
	})
	const writes: [string, string, unknown][] = []
	let refuse = true
	await page.route(
		(url) => /adminPages\.(create|update|save)/.test(url.pathname),
		(route) => {
			const { json } = route.request().postDataJSON()[0]
			writes.push([
				new URL(route.request().url()).pathname.split('.').pop()!,
				json.name,
				json.tagIds,
			])
			if (!refuse)
				return route.fulfill({
					json: [
						{
							result: {
								data: { json: { pageId: 2, slug: 'collected', version: 1 } },
							},
						},
					],
				})
			return route.fulfill({
				status: 500,
				json: [new Refusal('INTERNAL_SERVER_ERROR', 'Internal Server Error').answer],
			})
		},
	)
	await page.goto('/editor?autoTag=7')
	await useTheme(page, themeClass)
	const save = async () => {
		await pressSave(page)
		await page.getByRole('textbox', { name: 'Page name' }).fill('Collected')
		await page.getByRole('button', { name: 'Submit' }).click()
	}
	await typeAtEnd(page, 'A new page.')
	await save()
	await expect.poll(() => writes.length).toBe(1)
	refuse = false
	await save()
	await expect(page).toHaveURL(/\/editor\/collected$/)
	expect(writes).toEqual([
		['create', 'Collected', [7]],
		['create', 'Collected', [7]],
	])
})

// A new page whose first save landed but got no answer was made again by Save, as `-2`, and its
// name asked again. Save again sends the same key and a higher version, which saves that page.
test('a new page whose first save got no answer is saved again as the same page, its name kept', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
	})
	const creates: [string, number, string][] = []
	let answer = false
	await page.route(
		(url) => url.pathname.includes('adminPages.create'),
		(route) => {
			const { json } = route.request().postDataJSON()[0]
			creates.push([json.name, json.newVersion, json.savedFrom])
			if (!answer) return route.abort()
			return route.fulfill({
				json: [{ result: { data: { json: { pageId: 2, slug: 'named', version: 2 } } } }],
			})
		},
	)
	await page.goto('/editor')
	await useTheme(page, themeClass)
	const name = page.getByRole('textbox', { name: 'Page name' })
	await typeAtEnd(page, 'A new page.')
	await pressSave(page)
	await name.fill('Named')
	await page.getByRole('button', { name: 'Submit' }).click()
	await expect(
		page.getByRole('alert').filter({ hasText: "Couldn't get an answer from the server." }),
	).toBeVisible()
	await expect(page.locator('.editor-top-bar input'), 'the name kept').toHaveValue('Named')
	answer = true
	await pressSave(page)
	await expect(page).toHaveURL(/\/editor\/named$/)
	await expect(name, 'not asked again').toHaveCount(0)
	expect(creates.map(([named, version]) => [named, version])).toEqual([
		['Named', 1],
		['Named', 2],
	])
	expect(creates[1]?.[2], 'the same key').toBe(creates[0]?.[2])
})

// Whichever tab or device saved a page last replaced the other's work, unasked. A save refused as
// the page was saved elsewhere asks instead, and nothing else is said.
test('a save refused as the page was saved elsewhere asks whether to save over it', async ({
	page,
	themeClass,
}) => {
	await openStored(page, themeClass, oneParagraph)
	const text = page.locator('.tiptap.page-document p').first()
	await expect(text).toHaveText('A paragraph.')
	// Each save's version and the one it makes; refused while `refuse`, else taken.
	const saves: [number, number][] = []
	let refuse = true
	await page.route(
		(url) => url.pathname.includes('adminPages.save'),
		(route) => {
			const { json } = route.request().postDataJSON()[0]
			saves.push([json.version, json.newVersion])
			if (!refuse)
				return route.fulfill({
					json: [{ result: { data: { json: { version: json.newVersion } } } }],
				})
			return route.fulfill({
				status: 409,
				json: [
					new Refusal(
						'CONFLICT',
						'This page was saved somewhere else after you opened it',
					).answer,
				],
			})
		},
	)
	// The page as Save over it reads it now; null once it's deleted.
	let now: Json = { ...oneParagraph, version: 5, tags: [] }
	await fakeReplies(page, { 'adminPages.getWithTags': () => now })
	const question = page.getByRole('dialog', {
		name: 'This page was saved somewhere else after you opened it. Save over that version with yours?',
	})
	const saveOver = question.getByRole('button', { name: 'Save over it' })
	const alerts = page.getByRole('alert')

	await typeAtEnd(page, ' Typed.')
	await expect(text).toHaveText('A paragraph. Typed.')
	await pressSave(page)
	await expect(question).toBeVisible()
	await expect(alerts, 'nothing else said').toHaveCount(0)
	// Cancel: not saved, the edits stay, and the other version opens read-only in a new tab.
	await question.getByRole('button', { name: 'Cancel' }).click()
	await expect(page.getByText('Not saved. Your edits are still here.')).toBeVisible()
	await expect(text).toHaveText('A paragraph. Typed.')
	await expect(saysUnsaved(page)).toBeVisible()
	const opened = page.waitForEvent('popup')
	await page.getByRole('button', { name: 'Open the other version' }).click()
	const other = await opened
	await expect(other).toHaveURL(/\/stored$/)
	await other.close()
	// Save again asks again.
	await pressSave(page)
	await expect(question, 'asked again').toBeVisible()
	// Save over it saves from the version the page has now; saved again in between, it asks again.
	await saveOver.click()
	await expect(question, 'saved in between').toBeVisible()
	now = { ...oneParagraph, version: 7, tags: [] }
	refuse = false
	await saveOver.click()
	await expect(saysSaved(page)).toBeVisible()
	await expect(
		page.getByText('Not saved. Your edits are still here.'),
		'untrue once saved',
	).toHaveCount(0)
	expect(saves).toEqual([
		[1, 2],
		[1, 3],
		[5, 6],
		[7, 8],
	])
	// Deleted meanwhile: it says so, and the edits stay.
	refuse = true
	now = null
	await typeAtEnd(page, ' More.')
	await pressSave(page)
	await saveOver.click()
	await expect(alerts.filter({ hasText: 'This page has been deleted' })).toBeVisible()
	await expect(text).toHaveText('A paragraph. Typed. More.')
	expect(saves.at(-1), 'from the version saved last').toEqual([8, 9])
	await expect(saysUnsaved(page)).toBeVisible()
})

// New page in the pages list asked the name and made an empty page at once: an answer lost there
// made a second page too. It opens the editor; the page is made at its first Save.
test("the pages list's New page opens the editor, and the first Save asks the name", async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminPages.list': [],
		'adminTags.list': [],
		'adminPages.listTagAssignments': [],
	})
	const creates: string[] = []
	await page.route(
		(url) => url.pathname.includes('adminPages.create'),
		(route) => {
			creates.push(route.request().postDataJSON()[0].json.name)
			return route.fulfill({
				json: [{ result: { data: { json: { pageId: 2, slug: 'listed', version: 1 } } } }],
			})
		},
	)
	await page.goto('/admin/pages')
	await useTheme(page, themeClass)
	await page.getByRole('button', { name: 'New page' }).click()
	await expect(page).toHaveURL(/\/editor$/)
	await typeAtEnd(page, 'A new page.')
	expect(creates, 'not made by opening').toEqual([])
	await pressSave(page)
	await page.getByRole('textbox', { name: 'Page name' }).fill('Listed')
	await page.getByRole('button', { name: 'Submit' }).click()
	await expect(page).toHaveURL(/\/editor\/listed$/)
	expect(creates).toEqual(['Listed'])
})

// A list that comes after the page has appeared still says which way it scrolls, so a theme can
// keep its pinned actions column solid and fade what scrolls off: on a fresh visit it never said,
// as its scroll area wasn't there yet when the page looked for it.
test('the admin list says which way it scrolls when it loads after the page', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	await page.setViewportSize({ width: 390, height: 800 })
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminPages.list': Array.from({ length: 3 }, (_, i) => ({
			pageId: i + 1,
			slug: `a-rather-long-page-address-number-${i + 1}`,
			name: `A rather long page name number ${i + 1}`,
			imageUrl: null,
			published: true,
			createdAt: null,
			updatedAt: null,
		})),
		'adminTags.list': [],
		'adminPages.listTagAssignments': [],
	})
	// The list answers only after the page is up, showing "Loading…".
	await page.route(
		(url) => url.pathname.includes('adminPages.list'),
		async (route) => {
			await new Promise((done) => setTimeout(done, 500))
			await route.fallback()
		},
	)
	await page.goto('/admin/pages')
	await useTheme(page, themeClass)
	await expect(
		page.getByRole('cell', { name: 'A rather long page name number 1', exact: true }),
	).toBeVisible()
	const scrollArea = page.locator('.sl-scroll-x', { has: page.getByRole('table') })
	await expect(scrollArea, 'more to the right').toHaveClass(/\bsf-is-overflow-right\b/)
	await expect(scrollArea).not.toHaveClass(/\bsf-is-overflow-left\b/)
	await scrollArea.evaluate((area) => area.scrollBy({ left: 150 }))
	await expect(scrollArea, 'scrolled, more to the left').toHaveClass(/\bsf-is-overflow-left\b/)
})

// A page whose address was taken since (a code page the site added, or a platform page an update
// added) says so in the pages list, in the server's words, beside its address (T-303).
test("the pages list says when a page's address is taken", async ({ page, themeClass }) => {
	await steadyRequests(page)
	const row = (pageId: number, slug: string, addressTaken: string | null) => ({
		pageId,
		slug,
		name: `Page ${pageId}`,
		imageUrl: null,
		published: true,
		createdAt: null,
		updatedAt: null,
		addressTaken,
	})
	const said = "The address /contact is one of the site's own pages: choose another"
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminPages.list': [row(1, 'contact', said), row(2, 'about', null)],
		'adminTags.list': [],
		'adminPages.listTagAssignments': [],
	})
	await page.goto('/admin/pages')
	await useTheme(page, themeClass)
	const rowOf = (name: string) => page.getByRole('row').filter({ hasText: name })
	await expect(rowOf('Page 1').getByText(said)).toBeVisible()
	await expect(rowOf('Page 2').getByText('choose another')).toHaveCount(0)
})

// A page's slug may have several parts (T-308): typed whole in the slug box, it's sent in a slug's
// case, and the page's links go to its address of as many parts.
test("a page's slug of several parts is typed in the slug box, and its links go to it", async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	let slug = 'team'
	const sent: Json[] = []
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminPages.list': () => [
			{
				pageId: 1,
				slug,
				name: 'Stored',
				imageUrl: null,
				published: true,
				createdAt: null,
				updatedAt: null,
			},
		],
		'adminTags.list': [],
		'adminPages.listTagAssignments': [],
		'adminPages.update': (_address, input) => {
			sent.push(input)
			slug = 'about/team'
			return null
		},
		'Pages.getBySlug': (_address, input) =>
			input !== null
			&& typeof input === 'object'
			&& !Array.isArray(input)
			&& input['slug'] === slug
				? oneParagraph
				: null,
	})
	await page.goto('/admin/pages')
	await useTheme(page, themeClass)
	const changeSlug = async (typed: string) => {
		await page.getByRole('button', { name: 'Actions' }).click()
		await page.getByRole('button', { name: 'Change slug' }).locator('visible=true').click()
		// A published page's old address leads to it (T-309).
		await expect(page.locator('dialog[open]')).toContainText(
			'If the page is published, its old address will lead here.',
		)
		await page.locator('dialog[open] input').fill(typed)
		await page.keyboard.press('Enter')
	}
	await changeSlug('About/Team')
	await expect.poll(() => sent).toEqual([{ pageId: 1, slug: 'about/team' }])
	await page.getByRole('button', { name: 'Actions' }).click()
	await expect(page.getByRole('link', { name: 'View' }).locator('visible=true')).toHaveAttribute(
		'href',
		'/about/team',
	)
	await page.getByRole('link', { name: 'Edit' }).locator('visible=true').click()
	await expect(page).toHaveURL(/\/editor\/about\/team$/)
	await expect(page.locator('.tiptap.page-document p').first()).toHaveText('A paragraph.')
	await page.goto('/about/team')
	await expect(page.getByText('A paragraph.')).toBeVisible()
})

/** An admin's page, signed in, with pages whose names and addresses are wider than a phone. */
async function openAdmin(page: Page, themeClass: string | null, path: string) {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminPages.list': Array.from({ length: 3 }, (_, i) => ({
			pageId: i + 1,
			slug: `a-rather-long-page-address-number-${i + 1}`,
			name: `A rather long page name number ${i + 1}`,
			imageUrl: null,
			published: true,
			createdAt: null,
			updatedAt: null,
		})),
		'adminTags.list': [],
		'adminPages.listTagAssignments': [],
	})
	await page.goto(path)
	await useTheme(page, themeClass)
}

/** The admin pages' own nav, down their side. */
const adminNav = (page: Page) => page.getByRole('navigation', { name: 'Admin' })
/** A link in it, by its whole name. */
const navLink = (page: Page, name: string) =>
	adminNav(page).getByRole('link', { name, exact: true })

// The admin pages are one step from each other: a nav of them all on each, the one open marked.
// "The group they're in" is drawn by sf-on-ancestor: ARIA has no state for it (aria-current is
// the page itself), so the class SiteNav and SideNav mark it with is what's checked.
test('/admin opens Pages, and the admin nav moves between the admin pages', async ({
	page,
	themeClass,
}) => {
	await openAdmin(page, themeClass, '/admin')
	await expect(page).toHaveURL(/\/admin\/pages$/)
	await expect(page.locator('main h1')).toHaveText('Pages')
	const link = (name: string) => navLink(page, name)
	await expect(link('Pages')).toHaveAttribute('aria-current', 'page')
	await expect(
		page.locator('.site-nav').getByRole('button', { name: 'Account' }),
		'the account button: the group they are in',
	).toHaveClass(/\bsf-on-ancestor\b/)

	await link('Tags').click()
	await expect(page).toHaveURL(/\/admin\/collections$/)
	await expect(page.locator('main h1')).toHaveText('Tags')
	await expect(link('Tags')).toHaveAttribute('aria-current', 'page')
	await expect(link('Pages')).not.toHaveAttribute('aria-current', 'page')

	await link('Theme states').click()
	// The page's samples hold headings of their own.
	await expect(page.getByRole('heading', { level: 1, name: 'Theme states' })).toBeVisible()
	await expect(link('Theme states')).toHaveAttribute('aria-current', 'page')
	await expect(link('Themes'), 'Themes: the group they are in').toHaveClass(/\bsf-on-ancestor\b/)
	await expect(link('Themes')).not.toHaveAttribute('aria-current', 'page')

	await page.goBack()
	await expect(page.locator('main h1'), 'Back').toHaveText('Tags')
	await expect(link('Tags')).toHaveAttribute('aria-current', 'page')
})

// The admin nav and page sit between the page's margins, as the site's nav bar does; on a phone the
// nav is a row above the title, and the list's card, set to bleed, reaches the screen's edges with
// its rows on the page's line, marked as touching them; a list too wide scrolls in its card
// instead of widening the page (docs/design-system/essentials/side-margins.md, layout.md, "A
// column narrower than what's in it").
test('the admin nav lines up with the site nav bar, and on a phone is a row above the title', async ({
	page,
	themeClass,
}) => {
	await page.setViewportSize({ width: 1440, height: 900 })
	await openAdmin(page, themeClass, '/admin/pages')
	const bar = () => box(page.locator('.site-nav'))
	const list = page.locator('.sl-scroll-x', { has: page.getByRole('table') })
	await expect(
		page.getByRole('cell', { name: 'A rather long page name number 1', exact: true }),
	).toBeVisible()
	await settle(page)
	const firstLink = navLink(page, 'Pages')
	const wide = await bar()
	expect
		.soft(
			Math.abs((await box(firstLink)).left - wide.left),
			'wide: the nav starts with the bar',
		)
		.toBeLessThanOrEqual(1)
	expect
		.soft(
			Math.abs((await box(page.getByRole('searchbox'))).right - wide.right),
			'wide: the page ends with the bar',
		)
		.toBeLessThanOrEqual(1)
	const cardLocator = list.locator('..')
	await expect(cardLocator, "wide: the list's card isn't marked as at the edge").not.toHaveClass(
		/\bsf-is-edge-(left|right)\b/,
	)

	await page.setViewportSize({ width: 390, height: 844 })
	await settle(page)
	const phone = await bar()
	const title = await box(page.locator('main h1'))
	for (const name of ['Pages', 'Tags', 'Themes', 'Theme states'])
		expect
			.soft((await box(navLink(page, name))).bottom, `phone: ${name} above the title`)
			.toBeLessThanOrEqual(title.top)
	// The list's card, which holds its scroll area.
	const card = await box(cardLocator)
	const screen = await page.evaluate(() => document.documentElement.clientWidth)
	expect
		.soft(Math.abs(card.left), "phone: the list starts at the screen's edge")
		.toBeLessThanOrEqual(1)
	expect
		.soft(Math.abs(card.right - screen), "phone: the list ends at the screen's edge")
		.toBeLessThanOrEqual(1)
	await expect(cardLocator, 'phone: marked as touching both edges').toHaveClass(
		/(?=.*\bsf-is-edge-left\b)(?=.*\bsf-is-edge-right\b)/,
	)
	const firstCell = await box(list.getByRole('columnheader').first())
	expect
		.soft(
			Math.abs(firstCell.left - phone.left),
			"phone: the rows start on the page's line, as the bar does",
		)
		.toBeLessThanOrEqual(1)
	expect
		.soft(
			await list.evaluate((el) => el.scrollWidth > el.clientWidth),
			'phone: the list scrolls',
		)
		.toBe(true)
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
		),
		"phone: the page doesn't scroll sideways",
	).toBe(true)
})

// A site nav group is marked on its own links' pages only: every collection is one route, so
// /c/other is matched by the same route as the group's /c/first, with another collection.
test("a site nav group is marked on its own pages, not on another of the same route's", async ({
	page,
	themeClass,
}) => {
	await page.setViewportSize({ width: 1440, height: 900 })
	await steadyRequests(page)
	await fakeReplies(page, {
		'Tags.getBySlug': (_, input) => {
			const slug = (input as { slug: string }).slug
			return { tagId: 1, name: slug, slug, published: true }
		},
		'Pages.listByCollection': [],
	})
	const group = page.locator('.site-nav').getByRole('button', { name: 'Collections' })
	await page.goto('/c/first')
	await useTheme(page, themeClass)
	await expect(group, 'on one of its pages').toHaveClass(/\bsf-on-ancestor\b/)
	await moveTo(page, '/c/other')
	await expect(group, 'on another collection').not.toHaveClass(/\bsf-on-ancestor\b/)
})

// A tag box ticked for a save that fails is unticked again: the list reloads as it was, which
// doesn't change the box by itself. It stayed ticked.
test('a tag box whose save fails is unticked again', async ({ page, themeClass }) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminPages.list': [
			{
				pageId: 1,
				slug: 'stored',
				name: 'Stored',
				imageUrl: null,
				published: true,
				createdAt: null,
				updatedAt: null,
			},
		],
		'adminTags.list': [{ tagId: 1, name: 'News', slug: 'news', published: true, pageCount: 0 }],
		'adminPages.listTagAssignments': [],
	})
	await page.route(
		(url) => url.pathname.includes('adminPages.setTag'),
		(route) => route.abort(),
	)
	await page.goto('/admin/pages')
	await useTheme(page, themeClass)
	await page.getByRole('button', { name: 'Edit tags for Stored' }).click()
	const box = page.getByRole('checkbox', { name: 'News' })
	await box.click()
	await expect(
		page.getByRole('alert').filter({ hasText: "Couldn't get an answer from the server." }),
	).toBeVisible()
	await expect(box).not.toBeChecked()
})

// A failed tick went back only if it was the page's last: with another box ticked meanwhile, it
// stayed ticked though never saved.
test('a tag box whose save fails is unticked again, whatever was ticked after it', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	// What the server holds: the page is in Shop.
	const tagged = new Set([3])
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminPages.list': [
			{ pageId: 1, slug: 'stored', name: 'Stored', imageUrl: null, published: true },
		],
		'adminTags.list': [
			{ tagId: 1, name: 'News', slug: 'news', published: true, pageCount: 0 },
			{ tagId: 2, name: 'Events', slug: 'events', published: true, pageCount: 0 },
			{ tagId: 3, name: 'Shop', slug: 'shop', published: true, pageCount: 1 },
		],
		'adminPages.listTagAssignments': () =>
			[...tagged].map((tagId) => ({
				pageId: 1,
				tagId,
				name: String(tagId),
				slug: String(tagId),
			})),
	})
	// News's save is held until Events is ticked, then gets no answer; Events's is saved.
	let release!: () => void
	const held = new Promise<void>((done) => (release = done))
	await page.route(
		(url) => url.pathname.includes('adminPages.setTag'),
		async (route) => {
			const { tagId, tagged: on } = route.request().postDataJSON()[0].json
			if (tagId === 1) {
				await held
				return route.abort()
			}
			if (on) tagged.add(tagId)
			else tagged.delete(tagId)
			return route.fulfill({ json: [{ result: { data: { json: { pageId: 1 } } } }] })
		},
	)
	await page.goto('/admin/pages')
	await useTheme(page, themeClass)
	await page.getByRole('button', { name: 'Edit tags for Stored' }).click()
	const news = page.getByRole('checkbox', { name: 'News' })
	const events = page.getByRole('checkbox', { name: 'Events' })
	await news.click()
	await events.click()
	release()
	await expect(
		page.getByRole('alert').filter({ hasText: "Couldn't get an answer from the server." }),
	).toBeVisible()
	await expect.poll(() => [...tagged].sort()).toEqual([2, 3])
	await settle(page)
	await expect(news).not.toBeChecked()
	await expect(events).toBeChecked()
	await expect(page.getByRole('checkbox', { name: 'Shop' })).toBeChecked()
})

// A tick sent the page's whole set of tags, as the boxes showed it: with the page's tags not loaded,
// every box was unticked, and one tick took the page out of every other tag.
test("a tick changes only its own tag, and tags that didn't load can't be changed", async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	const failed = () => new Refusal('INTERNAL_SERVER_ERROR', 'Internal Server Error')
	let assignmentsFail = false
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminPages.list': [
			{ pageId: 1, slug: 'stored', name: 'Stored', imageUrl: null, published: true },
		],
		'adminTags.list': [
			{ tagId: 1, name: 'News', slug: 'news', published: true, pageCount: 1 },
			{ tagId: 2, name: 'Events', slug: 'events', published: true, pageCount: 1 },
			{ tagId: 3, name: 'Shop', slug: 'shop', published: true, pageCount: 0 },
		],
		'adminPages.listTagAssignments': () =>
			assignmentsFail
				? failed()
				: [
						{ pageId: 1, tagId: 1, name: 'News', slug: 'news' },
						{ pageId: 1, tagId: 2, name: 'Events', slug: 'events' },
					],
	})
	const sent: Json[] = []
	await page.route(
		(url) => url.pathname.includes('adminPages.'),
		(route) => {
			if (!/adminPages\.(update|setTag)/.test(route.request().url())) return route.fallback()
			sent.push(route.request().postDataJSON()[0].json)
			return route.fulfill({ json: [{ result: { data: { json: { pageId: 1 } } } }] })
		},
	)
	await page.goto('/admin/pages')
	await useTheme(page, themeClass)
	// The page's tags show in its row (the closed panel's boxes are named the same).
	const shownInRow = (name: string) =>
		page
			.getByRole('row', { name: /Stored/ })
			.getByText(name, { exact: true })
			.filter({ visible: true })
	await expect(shownInRow('News')).toBeVisible()
	await expect(shownInRow('Events')).toBeVisible()
	await page.getByRole('button', { name: 'Edit tags for Stored' }).click()
	await page.getByRole('checkbox', { name: 'Shop' }).click()
	await expect.poll(() => sent).toEqual([{ pageId: 1, tagId: 3, tagged: true }])

	assignmentsFail = true
	await page.goto('/admin/pages')
	await expect(
		page.getByRole('row', { name: /Stored/ }).getByText("Couldn't be loaded"),
	).toBeVisible()
	await expect(page.getByRole('button', { name: 'Edit tags for Stored' })).toHaveCount(0)
})

// Save sent every field as the form had loaded it: a field changed elsewhere since went back, and a
// language the form doesn't offer was cleared.
test('saving the account sends only the fields changed', async ({ page, themeClass }) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Ada', email: 'ada@example.test', roles: [] },
		'account.profile': {
			userId: 'ada',
			username: 'ada',
			firstName: 'Ada',
			lastName: 'Lovelace',
			displayName: 'Ada L',
			nickname: '',
			language: 'xx',
			gender: null,
			email: 'ada@example.test',
			emailVerified: true,
		},
	})
	const sent: Json[] = []
	await page.route(
		(url) => url.pathname.includes('account.updateProfile'),
		(route) => {
			sent.push(route.request().postDataJSON()[0].json)
			return route.fulfill({ json: [{ result: { data: { json: null } } }] })
		},
	)
	await page.goto('/account')
	await useTheme(page, themeClass)
	await page.getByLabel('Nickname').fill('Countess')
	await page.getByRole('button', { name: 'Save' }).click()
	await expect.poll(() => sent).toEqual([{ nickname: 'Countess' }])
})

// Leaving the account page dropped what was typed, without a word.
test('leaving the account with unsaved changes asks first, and not once they are saved', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	let nickname = ''
	let readFails = false
	await fakeReplies(page, {
		'session.get': { name: 'Ada', email: 'ada@example.test', roles: [] },
		'account.profile': () =>
			readFails
				? new Refusal('INTERNAL_SERVER_ERROR', 'Internal Server Error')
				: {
						userId: 'ada',
						username: 'ada',
						firstName: 'Ada',
						lastName: 'Lovelace',
						displayName: 'Ada L',
						nickname,
						language: '',
						gender: null,
						email: 'ada@example.test',
						emailVerified: true,
					},
	})
	await page.route(
		(url) => url.pathname.includes('account.updateProfile'),
		(route) => {
			// As the server keeps it: without the spaces round it.
			nickname = route.request().postDataJSON()[0].json.nickname.trim()
			return route.fulfill({ json: [{ result: { data: { json: null } } }] })
		},
	)
	await page.goto('/examples/code-page')
	await useTheme(page, themeClass)
	await moveTo(page, '/account')
	const field = page.getByLabel('Nickname')
	await expect(field).toHaveValue('')
	const question = leaveQuestion(page)
	await page.goBack()
	await expect(page, 'nothing typed').toHaveURL(/\/examples\/code-page$/)
	await page.goForward()

	await field.fill('Countess ')
	await page.goBack()
	await expect(question).toBeVisible()
	await settle(page)
	await expect(page, 'asked').toHaveURL(/\/account$/)
	await question.getByRole('button', { name: 'Cancel' }).click()
	await expect(field).toHaveValue('Countess ')

	await page.getByRole('button', { name: 'Save' }).click()
	await expect(page.getByText('Saved successfully')).toBeVisible()
	await expect(field, 'as the server keeps it').toHaveValue('Countess')
	await page.goBack()
	await expect(page, 'saved').toHaveURL(/\/examples\/code-page$/)
	await expect(question, 'saved').toHaveCount(0)

	// Saved, but reading it back fails: what was typed stays, and there's nothing to ask about.
	await page.goForward()
	await field.fill('Ada')
	readFails = true
	await page.getByRole('button', { name: 'Save' }).click()
	await expect(page.getByText('Something went wrong on our side')).toBeVisible()
	await expect(field, 'not read back').toHaveValue('Ada')
	await expect(page.getByText('Saved successfully')).toBeVisible()
	await page.goBack()
	await expect(page, 'saved, not read back').toHaveURL(/\/examples\/code-page$/)

	readFails = false
	await page.goForward()
	await field.fill('Lovelace')
	expect(await closingAsks(page), 'closing the tab').toBe(true)
})

// A reload of the profile (on coming back to the tab, or after a save) put every field back as
// loaded, wiping what was being typed.
test('a profile reload keeps what is being typed, and shows the rest as saved', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	let displayName = 'Ada L'
	await fakeReplies(page, {
		'session.get': { name: 'Ada', email: 'ada@example.test', roles: [] },
		'account.profile': () => ({
			userId: 'ada',
			username: 'ada',
			firstName: 'Ada',
			lastName: 'Lovelace',
			displayName,
			nickname: '',
			language: '',
			gender: null,
			email: 'ada@example.test',
			emailVerified: true,
		}),
	})
	await page.goto('/account')
	await useTheme(page, themeClass)
	await page.getByLabel('Nickname').fill('Countess')
	// Changed elsewhere, then the tab is come back to.
	displayName = 'Countess Lovelace'
	const reloaded = page.waitForResponse((response) => response.url().includes('account.profile'))
	await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
	await reloaded
	await expect(page.getByLabel('Display name')).toHaveValue('Countess Lovelace')
	await expect(page.getByLabel('Nickname')).toHaveValue('Countess')
})

// A promise of ours that fails with nothing waiting on it says so, as an error nothing caught
// does; one from another site's script (Google Maps', a browser extension's) is left to the
// browser.
test("a promise of ours that fails with nothing waiting says so, another site's doesn't", async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	const failing = (whose: string) => `Promise.reject(new Error('${whose} failed'))`
	// Served for other sites to use (CORS), as a map's script is. Chrome tells the page nothing of
	// another site's script's failures without it, which would leave this nothing to check.
	await page.route('https://elsewhere.test/widget.js', (route) =>
		route.fulfill({
			contentType: 'text/javascript',
			headers: { 'Access-Control-Allow-Origin': '*' },
			body: failing('Widget'),
		}),
	)
	await page.route('**/e2e-not-caught.js', (route) =>
		route.fulfill({ contentType: 'text/javascript', body: failing('Ours') }),
	)
	await page.goto('/')
	await useTheme(page, themeClass)
	// The failures the page is told of.
	await page.evaluate(() => {
		// The check's own list on the page.
		const heard: string[] = ((window as Window & { heard?: string[] }).heard = [])
		addEventListener('unhandledrejection', (event) => heard.push(event.reason.message))
	})
	await page.evaluate(
		(src) =>
			new Promise((loaded) => {
				const script = document.createElement('script')
				script.crossOrigin = 'anonymous'
				script.src = src
				script.onload = loaded
				document.head.append(script)
			}),
		'https://elsewhere.test/widget.js',
	)
	await page.addScriptTag({ url: '/e2e-not-caught.js' })
	await expect
		.poll(() => page.evaluate(() => (window as Window & { heard?: string[] }).heard))
		.toEqual(['Widget failed', 'Ours failed'])
	const toast = page
		.getByRole('alert')
		.filter({ hasText: 'Something went wrong. Please try again.' })
	await expect(toast).toBeVisible()
	// Shown once: the other site's would have counted on it.
	await expect(toast).not.toContainText('×')
})

// A toast that can't be shown must not become one more toast, which would fail the same way, without end.
// None can in a page that has been left, whose code WebKit can still run: the browser would be kept busy
// and the next page never open. Here the page that opened a window keeps hold of the page left in it, and
// has it fail.
test('a page that fails once it has been left leaves the browser working', async ({
	page,
	browserName,
}) => {
	test.skip(browserName !== 'webkit', 'Chrome runs none of its promises by then')
	await steadyRequests(page)
	await page.goto('/glossary')
	const opened = page.waitForEvent('popup')
	const left = await page.evaluateHandle(async () => {
		const other = window.open('/glossary')!
		await new Promise((loaded) => (other.onload = loaded))
		return { document: other.document }
	})
	const other = await opened
	await expect(other.getByRole('heading', { level: 1 })).toBeVisible()
	await other.goto('/')
	const toasts = await left.evaluate(async ({ document }) => {
		const app = (document.querySelector('#app') as any).__vue_app__
		app.config.errorHandler(new Error('Failed late'), null, '')
		await new Promise((done) => setTimeout(done, 100))
		return document.querySelectorAll('.toast').length
	})
	expect(toasts, 'the page left has something to say').toBe(1)
	await other.reload()
	await expect(other.getByRole('navigation').first()).toBeVisible()
	await other.close()
})
