import { FRAME_PAGE_ID } from '@sitefreq/shared/pageFrames'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import {
	appMessages,
	box,
	css,
	editorReady,
	fakeReplies,
	moveTo,
	settle,
	SITE_FOOTER,
	SITE_NAV,
	slugAsked,
	steadyRequests,
	storedPage,
	typeAtEnd,
	useDefaultFrame,
	useTheme,
	type Json,
} from './helpers'

// Page frames (T-300): a page holding `frame-page` is what other pages are shown in. The server's side
// (what's a frame, what may be chosen, saved or deleted) is api/test/pageFrames.test.mjs, and pages
// drawn ahead of time in one, serving.spec.ts.

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }
const text = (words: string) => ({ type: 'paragraph', content: [{ type: 'text', text: words }] })
const list = (...items: string[]) => ({
	type: 'bulletList',
	content: items.map((item) => ({ type: 'listItem', content: [text(item)] })),
})
const nav = { type: SITE_NAV }
const place = { type: FRAME_PAGE_ID }
const footer = (...content: Json[]) => ({ type: SITE_FOOTER, content })
const COLUMNS = '13c6b633-ee82-4bc9-951d-fc52b933eec9'
const COVER = '7f0b8f26-3f14-4d3e-9a2b-c1d5e8f47b90'
const columns = (...content: Json[]) => ({
	type: COLUMNS,
	attrs: { columns: 2, class: 'sl-collapse-sm' },
	content,
})
const frame = (pageId: number, ...content: Json[]) => ({
	pageId,
	version: 1,
	content: { type: 'doc', content },
})

// Wider than anything these hold: a theme's page may be 800 px (the test theme's).
const WIDE = 700

const sidebar = [
	text('A notice'),
	nav,
	columns({ type: 'div', content: [text('Beside'), list('One', 'Two')] }, place),
	footer(text('Privacy')),
]

test('a page is shown where its frame says, among the frame’s own blocks', async ({
	page,
	themeClass,
}) => {
	const problems = appMessages(page, ['error', 'warning'])
	await steadyRequests(page)
	await fakeReplies(page, {
		'Pages.getBySlug': storedPage('about-us', 'About', [
			text('The page'),
			list('In it', 'Too'),
		]),
	})
	await useDefaultFrame(page, sidebar)
	await page.goto('/about-us')
	await useTheme(page, themeClass)
	await expect(page.getByRole('main')).toHaveCount(1)
	const words = page.getByRole('main').getByText('The page', { exact: true })
	const notice = await box(page.getByText('A notice', { exact: true }))
	const beside = await box(page.getByText('Beside', { exact: true }))
	const inPage = await box(words)
	const header = await box(page.getByRole('banner'))
	expect(notice.bottom, 'the notice above the nav').toBeLessThanOrEqual(header.top)
	expect(beside.right, 'the page beside the column').toBeLessThanOrEqual(inPage.left)
	expect(Math.abs(beside.top - inPage.top), 'level with it').toBeLessThanOrEqual(1)
	expect(Math.abs(notice.left - header.left), 'on one line').toBeLessThanOrEqual(1)
	// The page has no margins of its own in a column.
	const main = await box(page.getByRole('main'))
	expect(Math.abs(inPage.left - main.left), 'no margin in a column').toBeLessThanOrEqual(1)
	await expect(page.getByRole('contentinfo')).toContainText('Privacy')
	// The page is short, so the footer is at the bottom of the screen.
	const foot = await box(page.getByRole('contentinfo'))
	expect(Math.abs(foot.bottom - 900), 'the footer at the bottom').toBeLessThanOrEqual(1)

	// Lists the author wrote have a page's spacing, in the frame and in the page; the nav's don't.
	const itemGap = (at: string) => css(page.locator(`${at} li`).first(), 'margin-bottom')
	const inFrame = await itemGap('.page-document ul.sf')
	expect(parseFloat(inFrame)).toBeGreaterThan(0)
	expect(await itemGap('main .page-document ul.sf')).toBe(inFrame)
	expect(await itemGap('.site-nav')).toBe('0px')

	// On a phone the columns stack, and the page lines up with the rest.
	await page.setViewportSize({ width: 375, height: 800 })
	await settle(page)
	const stacked = await box(words)
	const above = (await box(page.getByText('Two', { exact: true }))).bottom
	expect(stacked.top).toBeGreaterThan(above)
	expect(stacked.top - above, 'straight after it').toBeLessThan(60)
	expect(
		Math.abs(stacked.left - (await box(page.getByText('A notice', { exact: true }))).left),
		'on one line',
	).toBeLessThanOrEqual(1)
	expect(problems).toEqual([])
})

test('a nav pinned to the top of a frame stays there down a long page', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	const lines = Array.from({ length: 80 }, (_, n) => text(`Line ${n + 1}`))
	await fakeReplies(page, { 'Pages.getBySlug': storedPage('about-us', 'About', lines) })
	await useDefaultFrame(page, [
		{ ...nav, attrs: { class: 'sl-pin-top' } },
		place,
		footer(text('Privacy')),
	])
	await page.goto('/about-us')
	await useTheme(page, themeClass)
	const margin = (await box(page.getByRole('banner'))).top
	await page.evaluate(() => scrollTo(0, 900))
	await settle(page)
	expect((await box(page.getByRole('banner'))).top).toBe(0)
	// The footer straight after the page, the page margin between.
	const main = await box(page.getByRole('main'))
	const foot = await box(page.getByRole('contentinfo'))
	expect(Math.abs(foot.top - main.bottom - margin), 'the page margin').toBeLessThanOrEqual(1)
})

test('a frame with only a footer has nothing under it, though the page comes late', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	const only = { pageId: 7, version: 1, content: { type: 'doc', content: [place, footer()] } }
	await fakeReplies(page, {
		'Pages.getBySlug': { ...storedPage('about-us', 'About', [text('The page')]), frame: only },
	})
	let arrive: (() => void) | undefined
	const arrived = new Promise<void>((done) => (arrive = done))
	await page.route('**/page-content/*', async (route) => {
		await arrived
		await route.fallback()
	})
	await page.goto('/about-us')
	await useTheme(page, themeClass)
	await expect(page.getByRole('main')).toBeAttached()
	arrive?.()
	await expect(page.getByText('The page', { exact: true })).toBeVisible()
	await settle(page)
	expect(Math.abs((await box(page.getByRole('contentinfo'))).bottom - 900)).toBeLessThanOrEqual(1)
})

test('a page keeps its width in a block that fits what it holds', async ({ page, themeClass }) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'Pages.getBySlug': storedPage('about-us', 'About', [text('The page')]),
	})
	await useDefaultFrame(page, [{ type: COVER, content: [nav, place] }])
	await page.goto('/about-us')
	await useTheme(page, themeClass)
	await expect(page.getByText('The page', { exact: true })).toBeVisible()
	expect((await box(page.getByRole('main'))).width).toBeGreaterThan(WIDE)
	expect((await box(page.locator('.site-nav'))).width).toBeGreaterThan(WIDE)
})

test('what an author puts in a frame is as wide as on a page', async ({ page, themeClass }) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'Pages.getBySlug': storedPage('about-us', 'About', [text('The page')]),
	})
	const image = (width: number, height: number) => ({
		type: 'image',
		attrs: { src: `https://placehold.co/${width}x${height}`, alt: 'Logo' },
	})
	await useDefaultFrame(page, [
		image(100, 50),
		{
			...image(200, 60),
			attrs: { ...image(200, 60).attrs, alt: 'Centred', class: 'sl-center' },
		},
		{ type: 'horizontalRule' },
		{ type: 'heading', attrs: { level: 2, class: 'sl-center' }, content: text('Hi').content },
		place,
	])
	await page.goto('/about-us')
	await useTheme(page, themeClass)
	const logo = page.getByRole('img', { name: 'Logo' })
	await expect.poll(async () => (await box(logo)).width).toBe(100)
	expect((await box(logo)).height).toBe(50)
	expect((await box(page.getByRole('img', { name: 'Centred' }))).width).toBe(200)
	expect((await box(page.locator('hr'))).width).toBeGreaterThan(WIDE)
	expect((await box(page.getByRole('heading', { name: 'Hi' }))).width).toBeGreaterThan(400)
})

test('a page in a frame of its own never shows the default, and each keeps its own', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	// At an address of several parts, its frame is found by the whole slug (T-308).
	const landing = {
		...storedPage('guide/landing', 'Landing', [text('Welcome')]),
		isFrame: false,
	}
	const about = { ...storedPage('about-us', 'About', [text('About us')]), isFrame: false }
	await fakeReplies(page, {
		'Pages.getBySlug': (address) =>
			slugAsked(address) === 'guide/landing'
				? { ...landing, frame: frame(7, text('Only this'), place) }
				: { ...about, frame: null },
	})
	await useDefaultFrame(page, [nav, place, footer()])
	await page.addInitScript(() => {
		Object.assign(window, { navs: 0 })
		new MutationObserver(() => {
			if (document.querySelector('.site-nav')) Object.assign(window, { navs: 1 })
		}).observe(document, { childList: true, subtree: true })
	})
	await page.goto('/guide/landing')
	await useTheme(page, themeClass)
	await expect(page.getByText('Only this', { exact: true })).toBeVisible()
	await expect(page.getByRole('main')).toHaveText('Welcome')
	expect(await page.evaluate(() => Reflect.get(window, 'navs')), 'no nav shown first').toBe(0)
	await moveTo(page, '/about-us')
	await expect(page.getByRole('main')).toHaveText('About us')
	await expect(page.getByRole('navigation')).toBeVisible()
	await expect(page.getByText('Only this', { exact: true })).toHaveCount(0)
	await page.goBack()
	await expect(page.getByRole('main')).toHaveText('Welcome')
	await expect(page.getByRole('navigation')).toHaveCount(0)
})

test('a frame at its own address is shown as it is, with a gap for the page', async ({ page }) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'Pages.getBySlug': {
			...storedPage('wide', 'Wide', [nav, text('The frame'), place, footer()]),
			isFrame: true,
			frame: null,
		},
	})
	await page.goto('/wide')
	await expect(page.getByRole('main')).toHaveCount(1)
	await expect(page.getByRole('navigation')).toHaveCount(1)
	await expect(page.getByRole('main').getByText('The frame')).toBeVisible()
})

test('a frame that can’t be shown gives way to the platform’s own, and an admin is told', async ({
	page,
}) => {
	await steadyRequests(page)
	const gone = { type: '00000000-0000-4000-8000-000000000000' }
	const about = storedPage('about-us', 'About', [text('The page')])
	const told = page.getByText("This page's frame can't be shown")
	await fakeReplies(page, { 'Pages.getBySlug': about })
	await useDefaultFrame(page, [gone, place])
	await page.goto('/about-us')
	await expect(page.getByRole('main')).toHaveText('The page')
	await expect(page.getByRole('navigation')).toBeVisible()
	await expect(told, 'a visitor').toHaveCount(0)
	await fakeReplies(page, {
		'session.get': admin,
		'Pages.getBySlug': { pageId: 1, version: 1, ...about },
		'adminPages.list': [],
		listTagAssignments: [],
		'adminTags.list': [],
	})
	await page.goto('/about-us')
	await expect(told).toHaveCount(1)
	// The admin pages don't use it.
	await page.goto('/admin/pages')
	await expect(page.getByRole('heading', { name: 'Pages', exact: true })).toBeVisible()
	await expect(page.getByRole('banner')).toBeVisible()
	await expect(told).toHaveCount(0)
})

// ─── In the editor ───────────────────────────────────────────────────────

const inEditor = {
	'session.get': admin,
	'adminPages.list': [
		{ pageId: 7, slug: 'wide', name: 'Wide', published: false, isFrame: true, frameId: null },
		{ pageId: 8, slug: 'about-us', name: 'About', published: true, isFrame: false, frameId: 7 },
	].map((page) => ({ ...page, imageUrl: null, addressTaken: null, isDefaultFrame: false })),
	'adminTags.list': [],
	listTagAssignments: [],
}

test('a new page frame opens with the nav, the page’s place and the footer, and is saved as a page', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	let sent: Json = null
	await fakeReplies(page, {
		...inEditor,
		'adminPages.create': (_address, input) => {
			sent = input
			return { pageId: 9, slug: 'main', version: 1 }
		},
		'adminPages.getBySlug': null,
		'publicPages.defaultFrame': null,
	})
	await page.goto('/admin/frames')
	await useTheme(page, themeClass)
	await page.getByRole('button', { name: 'New page frame' }).click()
	const editor = page.locator('.tiptap.page-document')
	await expect(editor.getByText('Each page goes here')).toBeVisible()
	await expect(editor.getByRole('navigation', { includeHidden: true })).toBeVisible()
	// The nav is one piece: a press on a link of its selects it, and goes nowhere.
	await editorReady(page)
	const link = await box(editor.locator('.site-nav').getByText('Test site', { exact: true }))
	await page.mouse.click((link.left + link.right) / 2, (link.top + link.bottom) / 2)
	await expect(editor.locator('[data-own-parts]')).toHaveClass(/sf-on-targeted/)
	await expect(editor.locator('.sf-on-targeted'), 'only the nav').toHaveCount(1)
	await expect(page).toHaveURL(/\/editor\?frame=new$/)
	// The footer has nothing in it, so a button gives somewhere to type.
	await editor.getByRole('button', { name: 'Add a block' }).click()
	await page.keyboard.type('Privacy')
	await expect(editor.locator('footer')).toContainText('Privacy')
	await expect(editor.getByRole('button', { name: 'Add a block' })).toHaveCount(0)

	await page.getByRole('button', { name: 'Save', exact: true }).click()
	await page.getByRole('textbox', { name: 'Page name' }).fill('Main')
	await page.getByRole('button', { name: 'Submit' }).click()
	await expect.poll(() => sent).not.toBeNull()
	const { contentJson } = sent as unknown as { contentJson: string }
	const { content } = JSON.parse(contentJson) as { content: { type: string }[] }
	// The empty paragraph the editor keeps at the end isn't the page's.
	expect(content.map(({ type }) => type)).toEqual([SITE_NAV, FRAME_PAGE_ID, SITE_FOOTER])
	await expect(editor.locator(':scope > p')).toHaveCount(1)
})

test('a new page frame starts as a copy of the default', async ({ page }) => {
	await steadyRequests(page)
	await fakeReplies(page, { ...inEditor, 'adminPages.getBySlug': null })
	await useDefaultFrame(page, [text('The default’s notice'), nav, place])
	await page.goto('/editor?frame=new')
	const editor = page.locator('.tiptap.page-document')
	await expect(editor.getByText('The default’s notice')).toBeVisible()
	await expect(editor.getByText('Each page goes here')).toBeVisible()
	await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
})

test('typing in a new page frame, or before its nav, takes no block’s place', async ({ page }) => {
	await steadyRequests(page)
	await fakeReplies(page, { ...inEditor, 'adminPages.getBySlug': null })
	await page.goto('/editor?frame=new')
	const editor = page.locator('.tiptap.page-document')
	await expect(editor.getByText('Each page goes here')).toBeVisible()
	await expect(editor).toBeFocused()
	const kinds = () =>
		editor.evaluate(
			(el) =>
				(el as TiptapEditorHTMLElement).editor!.getJSON().content?.map(({ type }) => type)
				?? [],
		)
	await page.keyboard.type('Hello')
	await expect(editor).toContainText('Hello')
	expect(await kinds()).toEqual([SITE_NAV, FRAME_PAGE_ID, SITE_FOOTER, 'paragraph'])
	// Another nav, put in just before the page's place.
	const nav = await box(editor.locator('.site-nav'))
	await page.mouse.click((nav.left + nav.right) / 2, (nav.top + nav.bottom) / 2)
	await page.keyboard.press('Enter')
	await page.keyboard.type('/site-nav')
	await page.keyboard.press('Enter')
	await page.keyboard.type('After it')
	await expect(editor).toContainText('After it')
	expect((await kinds()).filter((kind) => kind !== 'paragraph')).toEqual([
		SITE_NAV,
		SITE_NAV,
		FRAME_PAGE_ID,
		SITE_FOOTER,
	])
})

test('a nav put in a line splits it there, and adds nothing to its words', async ({ page }) => {
	await steadyRequests(page)
	const about = { pageId: 8, version: 1, frameId: null, isFrame: false }
	await fakeReplies(page, {
		...inEditor,
		'adminPages.getBySlug': { ...about, ...storedPage('about-us', 'About', [text('abc def')]) },
	})
	await page.goto('/editor/about-us')
	const editor = page.locator('.tiptap.page-document')
	await expect(editor).toContainText('abc def')
	await editor.evaluate((el) =>
		(el as TiptapEditorHTMLElement).editor!.chain().focus().setTextSelection(5).run(),
	)
	await expect(editor).toBeFocused()
	await page.keyboard.type('/site-nav')
	await page.keyboard.press('Enter')
	await expect(editor.locator('.site-nav')).toHaveCount(1)
	const words = await editor.evaluate((el) =>
		(el as TiptapEditorHTMLElement)
			.editor!.getJSON()
			.content?.map(({ type, content }) =>
				type === 'paragraph'
					? (content ?? [])
							.map((part) => ('text' in part ? part.text : part.type))
							.join('|')
					: type,
			),
	)
	expect(words).toEqual(['abc ', SITE_NAV, 'def'])
})

test('a component with nothing in it has somewhere to type, and a plain box may be empty', async ({
	page,
}) => {
	await steadyRequests(page)
	const stored = storedPage('about-us', 'About', [
		// Clear of the toolbar, which is over the page's first lines.
		...Array.from({ length: 6 }, (_, n) => text(`Line ${n + 1}`)),
		{ type: 'div', content: [] },
		{ type: COLUMNS, content: [] },
		text('Last'),
	])
	await fakeReplies(page, {
		...inEditor,
		'adminPages.getBySlug': { pageId: 8, version: 1, frameId: null, isFrame: false, ...stored },
	})
	await page.goto('/editor/about-us')
	const add = page.getByRole('button', { name: 'Add a block' })
	await expect(add).toHaveCount(1)
	await add.click()
	await expect(page.locator('.tiptap.page-document')).toBeFocused()
	await page.keyboard.type('In the columns')
	await expect(page.locator('.tiptap .sl-columns')).toHaveText('In the columns')
	await expect(add).toHaveCount(0)
	await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
})

test('the slash menu adds the nav and the page’s place to a page', async ({ page }) => {
	await steadyRequests(page)
	await fakeReplies(page, { ...inEditor, 'adminPages.getBySlug': null })
	await page.goto('/editor')
	const editor = page.locator('.tiptap.page-document')
	await typeAtEnd(page, '')
	for (const name of ['site-nav', 'frame-page']) {
		await page.keyboard.type(`/${name}`)
		await expect(page.getByRole('option', { name })).toBeVisible()
		await page.keyboard.press('Enter')
		await page.keyboard.press('ControlOrMeta+End')
	}
	await expect(editor.locator('[data-own-parts] .site-nav')).toHaveCount(1)
	await expect(editor.getByText('Each page goes here')).toHaveCount(1)
	const kinds = await editor.evaluate(
		(el) =>
			(el as TiptapEditorHTMLElement).editor!.getJSON().content?.map(({ type }) => type)
			?? [],
	)
	expect(kinds.filter((kind) => kind !== 'paragraph')).toEqual([SITE_NAV, FRAME_PAGE_ID])
})

test('a page’s frame is chosen in the editor’s menu, and a refusal puts it back', async ({
	page,
}) => {
	await steadyRequests(page)
	const chosen: Json[] = []
	const about = { pageId: 8, version: 1, frameId: null, isFrame: false, frame: null }
	await fakeReplies(page, {
		...inEditor,
		'adminPages.getBySlug': {
			...about,
			...storedPage('about-us', 'About', [text('About us')]),
		},
		'adminPages.setFrame': (_address, input) => {
			chosen.push(input)
			return { pageId: 8 }
		},
	})
	await page.goto('/editor/about-us')
	await page.getByRole('button', { name: 'Editor actions' }).click()
	const choice = page.getByRole('combobox', { name: 'Page frame' })
	await expect(choice.locator('option')).toHaveText(['Default', 'Wide'])
	await expect(choice).toHaveValue('')
	await choice.selectOption('Wide')
	await expect.poll(() => chosen).toEqual([{ pageId: 8, frameId: 7 }])
	await expect(choice).toHaveValue('7')
	await expect(page.getByRole('button', { name: 'Saved' }), 'not an edit').toBeVisible()
})

test('Page frames lists each frame with the pages using it, and Pages the rest', async ({
	page,
	themeClass,
}) => {
	await steadyRequests(page)
	const asked: Json[] = []
	await fakeReplies(page, {
		...inEditor,
		'adminPages.setDefaultFrame': (_address, input) => {
			asked.push(input)
			return { pageId: 7 }
		},
		'publicPages.defaultFrame': null,
	})
	await page.goto('/admin/pages')
	await useTheme(page, themeClass)
	await expect(page.getByRole('row', { name: /About/ })).toBeVisible()
	await expect(page.getByRole('row', { name: /Wide/ })).toHaveCount(0)
	await page.getByRole('navigation', { name: 'Admin' }).getByText('Page frames').first().click()
	await expect(page).toHaveURL(/\/admin\/frames$/)
	const row = page.getByRole('row', { name: /Wide/ })
	await row.getByRole('button', { name: 'Pages using Wide' }).click()
	await expect(page.getByRole('link', { name: 'About', exact: true })).toHaveAttribute(
		'href',
		'/editor/about-us',
	)
	await page.keyboard.press('Escape')
	await row.getByRole('button', { name: 'Actions' }).click()
	await page.getByRole('button', { name: 'Use as default' }).click()
	await expect.poll(() => asked).toEqual([{ pageId: 7 }])
})
