import type { Page } from '@playwright/test'
import { joinDrawing } from '@sitefreq/api/drawingCut'
import { PROBLEM_REPORTS_PATH } from '@sitefreq/shared/problemReports'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import { fakeReplies, openSeeded, Refusal, steadyRequests, type Json, type Reply } from './helpers'

// Pages drawn ahead of time (T-279): an admin's page draws, in a realm of its own, what the server
// lists as not current, as a signed-out visitor sees it, and sends each outcome to be stored. The
// server's side (what's listed, what's stored, a store refused) is the API's tests
// (api/test/drawings.test.mjs): no check here can sign in, so the calls are faked. The realm's reads
// are faked the same way, as the test site's database holds no pages.

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }
const THEMES = { on: ['theme-root', 'theme-dark'], light: 'theme-root', dark: 'theme-dark' }

// The site's saved data as the server lists it, not as the page drawing them has it.
const SITE_DATA = {
	siteData: JSON.stringify({
		siteTitle: 'Drawn title',
		mainMenu: [{ title: 'Drawn link', to: '/' }],
		company: { phone: '01234' },
	}),
	siteDataFingerprint: 'as listed',
	defaultFrame: null,
}

// The stamp of the test site's build, as its server reads it.
const buildStamp = async (page: Page) => (await page.request.get('/sitefreq-stamp.txt')).text()

const text = (words: string) => ({ type: 'text', text: words })
const paragraph = (words: string) => ({ type: 'paragraph', content: [text(words)] })
const doc = (content: Json[]) => JSON.stringify({ type: 'doc', content })

interface StoredPage {
	slug: string
	name: string
	contentJson: string
}

// A published page as its public read returns it.
const pageRead = (pageId: number, { slug, name, contentJson }: StoredPage) => ({
	pageId,
	slug,
	name,
	imageUrl: null,
	published: true,
	version: 1,
	createdAt: '2026-12-28T00:00:00.000Z',
	updatedAt: '2026-12-28T00:00:00.000Z',
	contentJson,
})

// The editor's seeded page, as saved.
async function seededContent(page: Page, seed: 'tests' | 'true', last: string): Promise<string> {
	await openSeeded(page, seed, last, null)
	return page.evaluate(() =>
		JSON.stringify(
			document
				.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
				.editor!.getJSON(),
		),
	)
}

// A field of what a call was sent.
const field = (value: Json | undefined, name: string): Json | undefined =>
	value !== null && typeof value === 'object' && !Array.isArray(value) ? value[name] : undefined
const textIn = (value: Json | undefined, name: string): string | undefined => {
	const found = field(value, name)
	return typeof found === 'string' ? found : undefined
}

/** What the page sent to be stored: for which page or collection, and its outcome. */
interface Stored {
	slug: string
	outcome: Json | undefined
}

/**
 * Opens the site as an admin whose server lists these pages and collection as not current, and
 * returns what the page sends to be stored, which the server takes as sent.
 */
async function drawAsAdmin(
	page: Page,
	pages: StoredPage[],
	{
		collection,
		replies = {},
	}: {
		collection?: { slug: string; name: string; cards: StoredPage[] }
		replies?: Record<string, Reply>
	} = {},
): Promise<Stored[]> {
	const stamp = await buildStamp(page)
	const stored: Stored[] = []
	const readOf = (slug: string | undefined) => {
		const at = pages.findIndex((one) => one.slug === slug)
		const read = pages[at]
		return read ? pageRead(at + 1, read) : null
	}
	// Taken as sent: a drawing is stored as one, and why there's none as said.
	const take = (slug: string | undefined, input: Json): Json => {
		const outcome = field(input, 'outcome')
		stored.push({ slug: slug ?? '', outcome })
		return textIn(outcome, 'kind') === 'drawing' ? { kind: 'drawing' } : (outcome ?? null)
	}
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': admin,
		'drawings.notCurrent': {
			releaseStamp: stamp,
			publishedThemes: THEMES,
			...SITE_DATA,
			pages: pages.map(({ slug }, at) => ({ pageId: at + 1, slug })),
			collections: collection ? [{ tagId: 1, slug: collection.slug }] : [],
		},
		'publicPages.getBySlug': (_address, input) => readOf(textIn(input, 'slug')),
		...(collection && {
			'publicTags.getBySlug': {
				tagId: 1,
				slug: collection.slug,
				name: collection.name,
				published: true,
				createdAt: '2026-12-28T00:00:00.000Z',
				updatedAt: '2026-12-28T00:00:00.000Z',
			},
			'publicPages.listByCollection': collection.cards.map((card, at) => {
				const { contentJson: _, ...listed } = pageRead(100 + at, card)
				return listed
			}),
		}),
		'drawings.storePage': (_address, input) =>
			take(textIn(field(input, 'page'), 'slug'), input),
		'drawings.storeCollection': (_address, input) => take(collection?.slug, input),
		...replies,
	})
	await page.goto('/')
	return stored
}

// The problem reports the page sends from now on (T-301).
function reportsSent(page: Page): { problem: string; message: string }[] {
	const sent: { problem: string; message: string }[] = []
	page.on('request', (request) => {
		if (new URL(request.url()).pathname === PROBLEM_REPORTS_PATH)
			sent.push(request.postDataJSON())
	})
	return sent
}

// A drawing, joined, as a page shows it, without the app or its styles.
async function shown(page: Page, outcome: Json | undefined) {
	const frame = textIn(outcome, 'frame')
	const part = textIn(outcome, 'part')
	if (frame === undefined || part === undefined) throw new Error('Not a drawing')
	const view = await page.context().newPage()
	await view.setContent(
		`<!doctype html><title>Drawn</title><div id="app">${joinDrawing({ frame, part })}</div>`,
	)
	return view
}

test("an admin's page draws what isn't current as a signed-out visitor sees it, cut at the frame's marks", async ({
	page,
}) => {
	const tests = await seededContent(page, 'tests', '#align-cluster-x-end-last')
	const demo = await seededContent(page, 'true', '.page-document > :last-child')
	const pages = [
		{
			slug: 'home',
			name: 'Home',
			contentJson: doc([paragraph('Welcome to the drawn home page')]),
		},
		{ slug: 'tests', name: 'Tests', contentJson: tests },
		{ slug: 'demo', name: 'Demo', contentJson: demo },
	]
	const cards = [1, 2, 3].map((n) => ({
		slug: `card-${n}`,
		name: `Card number ${n}`,
		contentJson: doc([]),
	}))
	const stored = await drawAsAdmin(page, pages, {
		collection: { slug: 'news', name: 'News', cards },
	})
	await expect.poll(() => stored.length, { timeout: 30_000 }).toBe(4)
	for (const { slug, outcome } of stored) expect(textIn(outcome, 'kind'), slug).toBe('drawing')

	const drawn = (slug: string) => shown(page, stored.find((one) => one.slug === slug)?.outcome)
	for (const slug of ['home', 'tests', 'demo', 'news']) {
		const view = await drawn(slug)
		// The frame, signed out though the tab is an admin's.
		const nav = view.getByRole('navigation', { name: 'Main' })
		await expect(nav.getByRole('link', { name: 'Drawn title' })).toBeAttached()
		await expect(nav.getByRole('link', { name: 'Drawn link' })).toBeAttached()
		await expect(nav.getByRole('button', { name: 'Log in' })).toBeAttached()
		await expect(view.getByRole('link', { name: 'Edit' })).toHaveCount(0)
		await view.close()
	}
	const home = await drawn('home')
	await expect(home.getByText('Welcome to the drawn home page')).toBeAttached()
	await home.close()
	const testsPage = await drawn('tests')
	await expect(testsPage.getByRole('heading', { name: 'Layout test cases' })).toBeAttached()
	await testsPage.close()
	const news = await drawn('news')
	await expect(news.getByRole('heading', { name: 'News' })).toBeAttached()
	for (const n of [1, 2, 3]) await expect(news.getByText(`Card number ${n}`)).toBeAttached()
	await expect(news.getByRole('link', { name: 'New page' })).toHaveCount(0)
	await news.close()
})

test('a page drawn first and again after the rest of the batch comes out the same', async ({
	page,
}) => {
	const tests = await seededContent(page, 'tests', '#align-cluster-x-end-last')
	const demo = await seededContent(page, 'true', '.page-document > :last-child')
	const pages = [
		{ slug: 'tests', name: 'Tests', contentJson: tests },
		{ slug: 'demo', name: 'Demo', contentJson: demo },
		{ slug: 'home', name: 'Home', contentJson: doc([paragraph('Welcome home')]) },
	]
	const stamp = await buildStamp(page)
	const stored = await drawAsAdmin(page, pages, {
		replies: {
			// The tests page listed again last.
			'drawings.notCurrent': {
				releaseStamp: stamp,
				publishedThemes: THEMES,
				...SITE_DATA,
				pages: [
					{ pageId: 1, slug: 'tests' },
					{ pageId: 2, slug: 'demo' },
					{ pageId: 3, slug: 'home' },
					{ pageId: 1, slug: 'tests' },
				],
				collections: [],
			},
		},
	})
	await expect.poll(() => stored.length, { timeout: 30_000 }).toBe(4)
	expect(stored.map(({ slug }) => slug)).toEqual(['tests', 'demo', 'home', 'tests'])
	expect(textIn(stored[0]?.outcome, 'kind')).toBe('drawing')
	expect(stored[3]?.outcome).toEqual(stored[0]?.outcome)
})

test('a page whose content its blocks refuse has no drawing, the admin is told which page and which block, and it is reported', async ({
	page,
}) => {
	const reports = reportsSent(page)
	const stack = '535f350e-b2d6-4675-a371-cb582fee557c'
	const stored = await drawAsAdmin(page, [
		// A stack holds blocks, not words.
		{
			slug: 'broken',
			name: 'Broken',
			contentJson: doc([{ type: stack, content: [text('Loose words')] }]),
		},
	])
	await expect.poll(() => stored.length, { timeout: 30_000 }).toBe(1)
	expect(stored[0]?.outcome).toMatchObject({ kind: 'refusal', reason: 'cannot-draw' })
	const told = page.getByText(
		/The page “Broken” couldn't be drawn for visitors: .*<layout-stack>/,
	)
	await expect(told).toBeVisible()
	// The editor can't open it either: only the site's code can put it right.
	await expect.poll(() => reports.length).toBe(1)
	expect(reports[0]).toMatchObject({
		problem: "broken wasn't drawn",
		message: expect.stringContaining('<layout-stack>'),
	})
})

// Reported too, for the site's logs (T-301): a drawing that broke is a bug, ours or a component's,
// though the admin is told. Data the nav can't draw stands in for a component that throws.
test("a drawing that broke is reported for the site's logs once, with what broke and the pages it's on", async ({
	page,
}) => {
	const reports = reportsSent(page)
	const stamp = await buildStamp(page)
	const stored = await drawAsAdmin(
		page,
		[
			{ slug: 'home', name: 'Home', contentJson: doc([paragraph('Never drawn')]) },
			{ slug: 'about', name: 'About', contentJson: doc([paragraph('Never drawn')]) },
		],
		{
			replies: {
				'drawings.notCurrent': {
					releaseStamp: stamp,
					publishedThemes: THEMES,
					...SITE_DATA,
					// The frame's menu breaks, so every page does.
					siteData: JSON.stringify({ siteTitle: 'Drawn title', mainMenu: 5 }),
					pages: [
						{ pageId: 1, slug: 'home' },
						{ pageId: 2, slug: 'about' },
					],
					collections: [],
				},
			},
		},
	)
	await expect.poll(() => stored.length, { timeout: 30_000 }).toBe(2)
	for (const { outcome } of stored)
		expect(outcome).toMatchObject({ kind: 'refusal', reason: 'cannot-draw' })
	await expect.poll(() => reports.length).toBe(1)
	expect(reports[0]).toMatchObject({
		problem: "home, about weren't drawn",
		message: expect.stringContaining('iterable'),
	})
})

test("a page whose block's settings no longer fit is drawn without them, and the admin is told once, with its pages", async ({
	page,
}) => {
	const columns = {
		type: '13c6b633-ee82-4bc9-951d-fc52b933eec9',
		attrs: { columns: '{{company.phone}}' },
		content: [paragraph('In columns')],
	}
	const stored = await drawAsAdmin(page, [
		{ slug: 'one', name: 'One', contentJson: doc([columns]) },
		{ slug: 'two', name: 'Two', contentJson: doc([columns]) },
	])
	await expect(
		page.getByText(
			`<layout-columns>: columns is "01234": it takes 2, 3 or 4. It's on “One”, “Two”.`,
		),
	).toHaveCount(1)
	expect(stored.map(({ slug, outcome }) => [slug, textIn(outcome, 'kind')])).toEqual([
		['one', 'drawing'],
		['two', 'drawing'],
	])
})

test('a page holding a block that reads data has no drawing: the drawing reads only what its address reads', async ({
	page,
}) => {
	const reading = '0b6f3c1e-8d2a-4e7f-9a5c-3d1e2f4a6b8c'
	const reports = reportsSent(page)
	const stored = await drawAsAdmin(page, [
		{ slug: 'reading', name: 'Reading', contentJson: doc([{ type: reading }]) },
	])
	await expect.poll(() => stored.length, { timeout: 30_000 }).toBe(1)
	expect(stored[0]?.outcome).toMatchObject({ kind: 'refusal', reason: 'unexpected-read' })
	expect(textIn(stored[0]?.outcome, 'why')).toContain('publicTags.list')
	await expect(page.getByText(/The page “Reading” couldn't be drawn for visitors/)).toBeVisible()
	// A fault in the block's code, which the admin can't put right by editing: reported too.
	await expect.poll(() => reports.length).toBe(1)
	expect(reports[0]).toMatchObject({
		problem: "reading wasn't drawn",
		message: expect.stringContaining('publicTags.list'),
	})
})

test('a page whose read fails stores nothing, and the rest are drawn', async ({ page }) => {
	const fine = { slug: 'fine', name: 'Fine', contentJson: doc([paragraph('Read fine')]) }
	const stored = await drawAsAdmin(
		page,
		[{ slug: 'failing', name: 'Failing', contentJson: doc([paragraph('Never read')]) }, fine],
		{
			replies: {
				'publicPages.getBySlug': (_address, input) =>
					textIn(input, 'slug') === 'failing'
						? new Refusal('INTERNAL_SERVER_ERROR', 'Internal Server Error')
						: pageRead(2, fine),
			},
		},
	)
	await expect.poll(() => stored.length, { timeout: 30_000 }).toBe(1)
	expect(stored[0]).toMatchObject({ slug: 'fine', outcome: { kind: 'drawing' } })
	// Nothing more comes.
	await page.waitForTimeout(1000)
	expect(stored.map(({ slug }) => slug)).toEqual(['fine'])
})
