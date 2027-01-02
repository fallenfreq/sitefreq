import type { Page, TestInfo } from '@playwright/test'
import { FRAME_PAGE_ID } from '@sitefreq/shared/pageFrames'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from './fixtures'
import { fakeReplies, SITE_FOOTER, SITE_NAV, steadyRequests, type Json } from './helpers'

// Pages answered with their drawing made ahead of time (T-279), from the test site's own server and
// database: pages and a collection are stored in it, drawn by an admin's page (its sign-in and the
// store call faked, its reads the server's own), and each drawing stored as the store call would, its
// pieces in the site's drawing storage (T-306).
// Then the pages are asked for as a visitor, a crawler and a signed-in person.

const SITE = new URL('../../test-site', import.meta.url).pathname
const TITLE = 'Test site'

// Wrangler's local commands on the test site's data, as its server reads it: asked again a moment
// later while another browser's checks hold it.
function wrangler(args: string[]): string {
	for (let tries = 1; ; tries++)
		try {
			return execFileSync('pnpm', ['exec', 'wrangler', ...args, '--local'], {
				cwd: SITE,
				encoding: 'utf8',
				stdio: 'pipe',
			})
		} catch (error) {
			if (tries === 10) throw error
			Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300 + Math.random() * 700)
		}
}
// A file of this text, for a command to read.
function inFile(name: string, text: string): string {
	const file = join(mkdtempSync(join(tmpdir(), 'serving-')), name)
	writeFileSync(file, text)
	return file
}

// The test site's database (one statement or many).
function sql(statements: string): Json {
	const answer: Json = JSON.parse(
		wrangler(['d1', 'execute', 'DB', '--json', '--file', inFile('run.sql', statements)]),
	)
	return answer
}
const quoted = (text: string) => `'${text.replaceAll("'", "''")}'`

// A key's value in the test site's drawing storage.
const readFromStorage = (key: string): string =>
	wrangler(['kv', 'key', 'get', '--binding', 'DRAWINGS', key])

// Writes these keys to the test site's drawing storage.
function putInStorage(entries: { key: string; value: string }[]): void {
	wrangler([
		'kv',
		'bulk',
		'put',
		'--binding',
		'DRAWINGS',
		inFile('drawings.json', JSON.stringify(entries)),
	])
}
const rows = (answer: Json): Json[] => {
	const last = Array.isArray(answer) ? answer.at(-1) : null
	const results =
		last && typeof last === 'object' && !Array.isArray(last) ? last['results'] : null
	return Array.isArray(results) ? results : []
}
const textOf = (row: Json | undefined, name: string): string => {
	const value = row && typeof row === 'object' && !Array.isArray(row) ? row[name] : null
	if (typeof value === 'string') return value
	if (typeof value === 'number') return String(value)
	throw new Error(`No ${name} in ${JSON.stringify(row)}`)
}

const paragraph = (words: string) => ({
	type: 'paragraph',
	content: [{ type: 'text', text: words }],
})
// Long enough to scroll, with a video.
const longContent = (first: string) =>
	JSON.stringify({
		type: 'doc',
		content: [
			paragraph(first),
			{ type: 'youtube', attrs: { src: 'https://www.youtube.com/embed/aqz-KE-bpKQ' } },
			...Array.from({ length: 60 }, (_, n) => paragraph(`Line ${n + 1} of the page.`)),
			paragraph('The end of the page.'),
		],
	})

// A page frame with a notice above the nav, and the page beside a list of the frame's own.
const FRAME = JSON.stringify({
	type: 'doc',
	content: [
		paragraph('A notice in the frame'),
		{ type: SITE_NAV },
		{
			type: '13c6b633-ee82-4bc9-951d-fc52b933eec9',
			attrs: { columns: 2 },
			content: [
				{
					type: 'bulletList',
					content: [{ type: 'listItem', content: [paragraph('Beside the page')] }],
				},
				{ type: FRAME_PAGE_ID },
			],
		},
		{ type: SITE_FOOTER, content: [paragraph('Privacy')] },
	],
})

/** What this project's checks store, by its own slugs, so other checks' addresses are untouched. */
interface Stored {
	page: string
	/** A page whose slug holds letters beyond ASCII. */
	accented: string
	/** Pages whose slugs have several parts (T-308): one drawn, one not. */
	parts: string
	partsNotDrawn: string
	renamed: string
	/** A page in a page frame of its own, and that frame (T-300). */
	framed: string
	frame: string
	collection: string
	cards: string[]
	/** Old addresses (T-309): of the accented page, of the several-part one, of the unpublished
	 * frame, and one the served page has now. */
	oldAddresses: { accented: string; parts: string; frame: string; taken: string }
}

function storeRows(info: TestInfo): Stored {
	const suffix = `${info.project.name.replace(/\W+/g, '-').toLowerCase()}-${Date.now()}`
	const stored = {
		page: `served-${suffix}`,
		accented: `café-${suffix}`,
		parts: `guide-${suffix}/first-steps`,
		partsNotDrawn: `guide-${suffix}/not-drawn`,
		renamed: `renamed-${suffix}`,
		framed: `framed-${suffix}`,
		frame: `frame-${suffix}`,
		collection: `served-news-${suffix}`,
		cards: [1, 2, 3].map((n) => `served-card-${n}-${suffix}`),
	}
	const oldAddresses = {
		accented: `old-café-${suffix}`,
		parts: `old-guide-${suffix}`,
		frame: `old-frame-${suffix}`,
		taken: stored.page,
	}
	const pageRow = (slug: string, name: string, content: string) =>
		`INSERT INTO site_pages (slug, name, published, content_json, created_at, updated_at) VALUES (${quoted(slug)}, ${quoted(name)}, 1, ${quoted(content)}, unixepoch(), unixepoch());`
	sql(
		[
			pageRow(stored.page, 'Served page', longContent('Words drawn ahead of time')),
			pageRow(stored.accented, 'Café page', longContent('Coffee drawn ahead of time')),
			pageRow(stored.parts, 'First steps', longContent('A guide drawn ahead of time')),
			pageRow(stored.partsNotDrawn, 'Not drawn', longContent('A guide read by the app')),
			pageRow(stored.renamed, 'Before the rename', longContent('A page to rename')),
			pageRow(stored.framed, 'Framed page', longContent('In a frame of its own')),
			pageRow(stored.frame, 'Frame', FRAME),
			`UPDATE site_pages SET is_frame = 1, published = 0 WHERE slug = ${quoted(stored.frame)};`,
			`UPDATE site_pages SET frame_id = (SELECT page_id FROM site_pages WHERE slug = ${quoted(stored.frame)}) WHERE slug = ${quoted(stored.framed)};`,
			...stored.cards.map((slug, n) =>
				pageRow(slug, `Card number ${n + 1}`, longContent(`Card ${n + 1}`)),
			),
			`INSERT INTO site_tags (name, slug, published, created_at, updated_at) VALUES ('Served news', ${quoted(stored.collection)}, 1, unixepoch(), unixepoch());`,
			...stored.cards.map(
				(slug) =>
					`INSERT INTO site_page_tags (page_id, tag_id) SELECT p.page_id, t.tag_id FROM site_pages p, site_tags t WHERE p.slug = ${quoted(slug)} AND t.slug = ${quoted(stored.collection)};`,
			),
			// As the pages router keeps them; one at the served page's own address, as SQL may write.
			...(
				[
					[oldAddresses.accented, stored.accented],
					[oldAddresses.parts, stored.parts],
					[oldAddresses.frame, stored.frame],
					[oldAddresses.taken, stored.accented],
				] as const
			).map(
				([old, slug]) =>
					`INSERT INTO site_page_old_addresses (slug, page_id) SELECT ${quoted(old)}, page_id FROM site_pages WHERE slug = ${quoted(slug)};`,
			),
		].join('\n'),
	)
	return { ...stored, oldAddresses }
}

function dropRows(stored: Stored): void {
	const slugs = [
		stored.page,
		stored.accented,
		stored.parts,
		stored.partsNotDrawn,
		stored.renamed,
		stored.framed,
		...stored.cards,
	]
		.map(quoted)
		.join(', ')
	sql(
		[
			`DELETE FROM site_pages WHERE slug IN (${slugs});`,
			// After the page in it.
			`DELETE FROM site_pages WHERE slug = ${quoted(stored.frame)};`,
			`DELETE FROM site_tags WHERE slug = ${quoted(stored.collection)};`,
			'DELETE FROM site_frames WHERE frame_key NOT IN (SELECT frame_key FROM page_drawings) AND frame_key NOT IN (SELECT frame_key FROM collection_drawings);',
		].join('\n'),
	)
}

const field = (value: Json | undefined, name: string): Json | undefined =>
	value !== null && typeof value === 'object' && !Array.isArray(value) ? value[name] : undefined

/**
 * Draws these pages and collections on an admin's page, as its server would list them, and stores
 * each drawing as the store call would: its frame in the database, its part, and a page's content
 * at the version drawn, in the drawing storage, and the row naming them with what it was drawn
 * from.
 */
async function drawAndStore(page: Page, slugs: { pages: string[]; collections: string[] }) {
	const [design] = rows(sql('SELECT published_themes FROM site_design;'))
	const themesText = textOf(design, 'published_themes')
	const publishedThemes: Json = JSON.parse(themesText)
	const releaseStamp = await (await page.request.get('/sitefreq-stamp.txt')).text()
	const read: Json = await (await page.request.get('/trpc/publicSiteData.get')).json()
	const siteData = field(field(field(read, 'result'), 'data'), 'json') ?? null
	const frameRead: Json = await (await page.request.get('/trpc/publicPages.defaultFrame')).json()
	const defaultFrame = field(field(field(frameRead, 'result'), 'data'), 'json') ?? null
	const siteDataFingerprint = createHash('sha256').update(String(siteData)).digest('hex')
	const ids = (table: string, id: string, list: string[]) =>
		rows(
			sql(
				`SELECT ${id} AS id, slug FROM ${table} WHERE slug IN (${list.map(quoted).join(', ') || "''"});`,
			),
		).map((row) => ({
			[id === 'page_id' ? 'pageId' : 'tagId']: Number(textOf(row, 'id')),
			slug: textOf(row, 'slug'),
		}))
	const drawn: { kind: 'page' | 'collection'; input: Json }[] = []
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'drawings.notCurrent': {
			releaseStamp,
			publishedThemes,
			siteData,
			siteDataFingerprint,
			defaultFrame,
			pages: ids('site_pages', 'page_id', slugs.pages),
			collections: ids('site_tags', 'tag_id', slugs.collections),
		},
		'drawings.storePage': (_address, input) => {
			drawn.push({ kind: 'page', input })
			return { kind: 'drawing' }
		},
		'drawings.storeCollection': (_address, input) => {
			drawn.push({ kind: 'collection', input })
			return { kind: 'drawing' }
		},
	})
	await page.goto('/examples/code-page')
	const count = slugs.pages.length + slugs.collections.length
	await expect.poll(() => drawn.length, { timeout: 30_000 }).toBe(count)
	await page.unrouteAll({ behavior: 'ignoreErrors' })

	const pages = new Map(
		rows(
			sql(
				`SELECT page_id, version, content_json FROM site_pages WHERE slug IN (${slugs.pages.map(quoted).join(', ') || "''"});`,
			),
		).map((row) => [
			Number(textOf(row, 'page_id')),
			{ version: textOf(row, 'version'), content: textOf(row, 'content_json') },
		]),
	)
	const pieces: { key: string; value: string }[] = []
	const statements = drawn.map(({ kind, input }, n) => {
		const outcome = field(input, 'outcome')
		const frame = field(outcome, 'frame')
		const part = field(outcome, 'part')
		if (typeof frame !== 'string' || typeof part !== 'string')
			throw new Error(`Not drawn: ${JSON.stringify(outcome)}`)
		const key = `${Date.now().toString(16)}${n}`.padEnd(64, '0')
		const frameRow = `INSERT OR IGNORE INTO site_frames (frame_key, html) VALUES (${quoted(key)}, ${quoted(frame)});`
		const inFrame = (name: string) => Number(field(field(input, 'frame'), name)) || 'NULL'
		const drawnWith = `${quoted(releaseStamp)}, ${quoted(themesText)}, ${quoted(siteDataFingerprint)}, ${inFrame('pageId')}, ${inFrame('version')}`
		if (kind === 'page') {
			const pageId = Number(field(input, 'pageId'))
			const stored = pages.get(pageId)
			if (!stored) throw new Error(`No page ${pageId}`)
			const partKey = `page/${pageId}/part/${randomUUID()}`
			pieces.push(
				{ key: partKey, value: part },
				// Safe for a script, as the store keeps it.
				{
					key: `page/${pageId}/content/${stored.version}`,
					value: stored.content.replaceAll('<', '\\u003c'),
				},
			)
			return `${frameRow}
INSERT OR REPLACE INTO page_drawings (page_id, frame_key, part_key, version, slug, name, image_url, release_stamp, published_themes, site_data_fingerprint, frame_page_id, frame_version)
SELECT page_id, ${quoted(key)}, ${quoted(partKey)}, version, slug, name, image_url, ${drawnWith} FROM site_pages WHERE page_id = ${pageId};`
		}
		const tagId = Number(field(input, 'tagId'))
		const fingerprint = field(input, 'fingerprint')
		if (typeof fingerprint !== 'string') throw new Error('No fingerprint')
		const partKey = `collection/${tagId}/part/${randomUUID()}`
		pieces.push({ key: partKey, value: part })
		return `${frameRow}
INSERT OR REPLACE INTO collection_drawings (tag_id, frame_key, part_key, fingerprint, release_stamp, published_themes, site_data_fingerprint, frame_page_id, frame_version)
VALUES (${tagId}, ${quoted(key)}, ${quoted(partKey)}, ${quoted(fingerprint)}, ${drawnWith});`
	})
	putInStorage(pieces)
	sql(statements.join('\n'))
}

// What a page's answer says without running any script: its status, and its document.
async function fetched(page: Page, path: string, headers: Record<string, string> = {}) {
	const answer = await page.request.get(path, { headers, maxRedirects: 0 })
	const view = await page.context().newPage()
	await view.route('**/*', (route) => route.abort())
	await view.setContent(await answer.text(), { waitUntil: 'commit' })
	return { status: answer.status(), headers: answer.headers(), view }
}

// The policy's violations, from the page's first script on.
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
	await page.addInitScript(() => {
		const seen: string[] = []
		Object.assign(window, { policyViolations: seen })
		addEventListener('securitypolicyviolation', (event) =>
			seen.push(`${event.violatedDirective}: ${event.blockedURI}`),
		)
	})
	return () =>
		page.evaluate(() => {
			const seen: unknown = Reflect.get(window, 'policyViolations')
			return Array.isArray(seen) ? seen.map(String) : []
		})
}

// Whether the app has started on the page: Vue marks the element it's mounted on.
const appStarted = (page: Page) => page.locator('#app').evaluate((app) => '__vue_app__' in app)

test.describe.configure({ mode: 'serial' })

let stored: Stored
test.beforeAll(async ({ browser }, info) => {
	info.setTimeout(120_000)
	stored = storeRows(info)
	const page = await browser.newPage()
	await drawAndStore(page, {
		pages: [
			stored.page,
			stored.accented,
			stored.parts,
			stored.renamed,
			stored.framed,
			...stored.cards,
		],
		collections: [stored.collection],
	})
	await page.close()
})
test.afterAll(() => dropRows(stored))

test('a page drawn ahead of time is answered with its drawing, title and tags, with no script run', async ({
	page,
}) => {
	const { status, headers, view } = await fetched(page, `/${stored.page}`)
	expect(status).toBe(200)
	expect(headers['cache-control']).toBe('private, no-cache')
	expect(headers['etag']).toBeUndefined()
	await expect(view).toHaveTitle(`Served page · ${TITLE}`)
	await expect(view.getByText('Words drawn ahead of time')).toBeVisible()
	await expect(view.getByText('Loading…')).toHaveCount(0)
	// The frame as a signed-out visitor sees it.
	await expect(
		view
			.getByRole('navigation', { name: 'Main' })
			.getByRole('link', { name: 'A page in code' }),
	).toBeVisible()
	const address = `http://localhost:8789/${stored.page}`
	await expect(view.locator('link[rel="canonical"]')).toHaveAttribute('href', address)
	await expect(view.locator('meta[property="og:title"]')).toHaveAttribute(
		'content',
		'Served page',
	)
	await expect(view.locator('meta[property="og:url"]')).toHaveAttribute('content', address)
	await expect(view.locator('meta[property="og:site_name"]')).toHaveAttribute('content', TITLE)
	await expect(view.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article')
})

test("a collection drawn ahead of time is answered with its cards, by its rows' names", async ({
	page,
}) => {
	const { status, view } = await fetched(page, `/c/${stored.collection}`)
	expect(status).toBe(200)
	await expect(view).toHaveTitle(`Served news · ${TITLE}`)
	await expect(view.getByRole('heading', { name: 'Served news' })).toBeVisible()
	for (const n of [1, 2, 3]) await expect(view.getByText(`Card number ${n}`)).toBeVisible()

	// A page it opens is the page's own address.
	const opened = await fetched(page, `/c/${stored.collection}?open=${stored.cards[1]}`)
	await expect(opened.view.locator('link[rel="canonical"]')).toHaveAttribute(
		'href',
		`http://localhost:8789/${stored.cards[1]}`,
	)
	await expect(opened.view).toHaveTitle(`Card number 2 · ${TITLE}`)
	const elsewhere = await fetched(page, `/c/${stored.collection}?open=${stored.page}`)
	await expect(elsewhere.view.locator('link[rel="canonical"]')).toHaveAttribute(
		'href',
		`http://localhost:8789/c/${stored.collection}`,
	)
})

test('a page is found and answered with its drawing by its address, in any alphabet and in capitals', async ({
	page,
}) => {
	const accented = await fetched(page, `/${encodeURIComponent(stored.accented)}`)
	expect(accented.status).toBe(200)
	await expect(accented.view).toHaveTitle(`Café page · ${TITLE}`)
	await expect(accented.view.getByText('Coffee drawn ahead of time')).toBeVisible()
	const capitals = await fetched(page, `/${stored.page.toUpperCase()}`)
	expect(capitals.status).toBe(200)
	await expect(capitals.view.getByText('Words drawn ahead of time')).toBeVisible()
})

test('a page whose slug has several parts is answered drawn at its address, and read by the app by its parts undrawn', async ({
	page,
}) => {
	const drawn = await fetched(page, `/${stored.parts}`)
	expect(drawn.status).toBe(200)
	await expect(drawn.view).toHaveTitle(`First steps · ${TITLE}`)
	await expect(drawn.view.getByText('A guide drawn ahead of time')).toBeVisible()
	await expect(drawn.view.locator('link[rel="canonical"]')).toHaveAttribute(
		'href',
		`http://localhost:8789/${stored.parts}`,
	)
	const read = page.waitForResponse(`**/page-content/${stored.partsNotDrawn}`)
	await page.goto(`/${stored.partsNotDrawn}`)
	expect((await read).status()).toBe(200)
	await expect(page.getByText('A guide read by the app')).toBeVisible()
	await expect(page).toHaveTitle(`Not drawn · ${TITLE}`)
})

test('an address naming nothing published answers 404; any other address, the app', async ({
	page,
}) => {
	// Nothing by that name, not a slug, too long to be one, or not decodable: none fails the reads,
	// which would answer it as any other address (200).
	for (const address of [
		'/no-such-page',
		'/c/no-such-collection',
		'/two%20words',
		`/${'a'.repeat(300)}`,
		'/caf%E0',
		'/c/%E0%A4%A',
		// No fixed route has them, and no page can (a platform word comes first in two).
		'/foo/bar',
		'/admin/nope',
		'/preview/about',
	])
		expect((await page.request.get(address, { maxRedirects: 0 })).status(), address).toBe(404)
	expect((await page.request.get('/examples/code-page', { maxRedirects: 0 })).status()).toBe(200)
	const index = await page.request.get('/index.html', { maxRedirects: 0 })
	expect(index.status()).toBe(307)
	expect(index.headers()['location']).toMatch(/^(http:\/\/localhost:8789)?\/$/)
})

test("a published page's old address moves for good to the page, its query kept, signed in or out", async ({
	page,
}) => {
	const { oldAddresses } = stored
	for (const headers of [{}, { Cookie: 'sitefreq-session=someone' }]) {
		const moved = async (address: string) => {
			const answer = await page.request.get(address, { headers, maxRedirects: 0 })
			expect(answer.status(), address).toBe(301)
			expect(answer.headers()['cache-control'], address).toBe('no-cache')
			return answer.headers()['location']
		}
		expect(await moved(`/${encodeURIComponent(oldAddresses.accented)}?x=1`)).toBe(
			`/${encodeURIComponent(stored.accented)}?x=1`,
		)
		expect(await moved(`/${oldAddresses.parts.toUpperCase()}`)).toBe(`/${stored.parts}`)
		// Not to a page that isn't published, which says nothing of where it is.
		const unpublished = await page.request.get(`/${oldAddresses.frame}`, {
			headers,
			maxRedirects: 0,
		})
		expect(unpublished.status()).not.toBe(301)
		expect(unpublished.headers()['location']).toBeUndefined()
		// A page at the address is answered as itself.
		const itself = await page.request.get(`/${oldAddresses.taken}`, {
			headers,
			maxRedirects: 0,
		})
		expect(itself.status()).toBe(200)
	}
	// Followed, as a browser does.
	await page.goto(`/${oldAddresses.parts}`)
	await expect(page).toHaveURL(new RegExp(`/${stored.parts}$`))
	await expect(page.getByText('A guide drawn ahead of time')).toBeVisible()
})

// An old site's address (`/about.html`) can't be a slug, no page is at `/foo/bar`, and no
// collection is at `/c/no-such-collection`: the app says the page isn't there, as the server does,
// rather than that it failed to load it.
test("an address that can't be a page's says the page isn't there", async ({ page }) => {
	for (const address of ['/about.html', '/foo/bar', '/c/no-such-collection']) {
		await page.goto(address)
		await expect(page.getByText('Page not found.'), address).toBeVisible()
		await expect(page.getByRole('alert'), address).toHaveCount(0)
	}
})

test("the app's own addresses, the platform's and the site's, are never read as pages", async ({
	page,
}) => {
	// The site's /about, of one segment, as a page's would be: the server reads the site's routes.
	for (const address of ['/glossary', '/admin', '/editor', '/account', '/no-access', '/about'])
		expect((await page.request.get(address, { maxRedirects: 0 })).status(), address).toBe(200)
	// The site's files send /index to the site's page, before the server is asked: a platform word.
	const index = await page.request.get('/index', { maxRedirects: 0 })
	expect(index.status()).toBe(307)
	expect(index.headers()['location']).toMatch(/^(http:\/\/localhost:8789)?\/$/)
})

test('a signed-in request is answered with the app as before', async ({ page }) => {
	const { status, view } = await fetched(page, `/${stored.page}`, {
		Cookie: 'sitefreq-session=someone',
	})
	expect(status).toBe(200)
	await expect(view.getByText('Loading…')).toBeAttached()
	await expect(view.getByText('Words drawn ahead of time')).toHaveCount(0)
})

test('a renamed page is answered as before until it is drawn again, then with its new name', async ({
	page,
}) => {
	sql(
		`UPDATE site_pages SET name = 'After the rename', updated_at = unixepoch() WHERE slug = ${quoted(stored.renamed)};`,
	)
	const before = await fetched(page, `/${stored.renamed}`)
	await expect(before.view).toHaveTitle(`After the rename · ${TITLE}`)
	await expect(before.view.getByText('A page to rename')).toHaveCount(0)
	await expect(before.view.getByText('Loading…')).toBeAttached()

	await drawAndStore(page, { pages: [stored.renamed], collections: [] })
	const after = await fetched(page, `/${stored.renamed}`)
	await expect(after.view.getByText('A page to rename')).toBeVisible()
})

// Its header would show the old title and menu.
test("a page drawn with a title or menu that isn't the site's now is answered without its drawing", async ({
	page,
}) => {
	const { view: before } = await fetched(page, `/${stored.renamed}`)
	// In the bar, and in the menu of a narrow one.
	await expect(before.locator('#app nav').getByText('A page in code').first()).toBeAttached()
	sql(
		`UPDATE page_drawings SET site_data_fingerprint = 'another' WHERE slug = ${quoted(stored.renamed)};`,
	)
	const { view, status } = await fetched(page, `/${stored.renamed}`)
	expect(status).toBe(200)
	await expect(view.locator('#app nav')).toHaveCount(0)
	expect(await view.title()).toContain(TITLE)
	await page.goto(`/${stored.renamed}`)
	await expect(
		page
			.getByRole('navigation', { name: 'Main' })
			.getByRole('link', { name: 'A page in code' }),
	).toBeVisible()
	await drawAndStore(page, { pages: [stored.renamed], collections: [] })
})

test('a page drawn in a page frame of its own is answered and taken over in it, until the frame is saved again', async ({
	page,
}) => {
	const { status, view } = await fetched(page, `/${stored.framed}`)
	expect(status).toBe(200)
	await expect(view.getByText('A notice in the frame')).toBeVisible()
	await expect(view.locator('main').getByText('In a frame of its own')).toBeVisible()
	await expect(view.locator('footer')).toContainText('Privacy')
	const messages: string[] = []
	page.on('console', (message) => messages.push(message.text()))
	await page.goto(`/${stored.framed}`)
	await expect.poll(() => appStarted(page)).toBe(true)
	await expect(page.getByText('A notice in the frame')).toBeVisible()
	await expect(page.locator('main').getByText('In a frame of its own')).toBeVisible()
	expect(messages.filter((message) => /hydrat/i.test(message))).toEqual([])
	// On to a page in the default frame, and back.
	await page
		.getByRole('navigation', { name: 'Main' })
		.getByRole('link', { name: 'A page in code' })
		.click()
	await expect(page).toHaveURL(/code-page/)
	await expect(page.getByText('A notice in the frame')).toHaveCount(0)
	await page.goBack()
	await expect(page.getByText('A notice in the frame')).toBeVisible()

	sql(
		`UPDATE site_pages SET version = version + 1, content_json = replace(content_json, 'A notice', 'Another') WHERE slug = ${quoted(stored.frame)};`,
	)
	const { view: after } = await fetched(page, `/${stored.framed}`)
	await expect(after.locator('#app nav')).toHaveCount(0)
	await page.goto(`/${stored.framed}`)
	await expect(page.getByText('Another in the frame')).toBeVisible()
})

test('the sitemap lists what is published, at the site’s own address', async ({ page }) => {
	const sitemap = await (await page.request.get('/sitemap.xml')).text()
	expect(sitemap).toContain(`<loc>http://localhost:8789/${stored.page}</loc>`)
	expect(sitemap).toContain(`<loc>http://localhost:8789/${stored.parts}</loc>`)
	expect(sitemap).toContain(`<loc>http://localhost:8789/c/${stored.collection}</loc>`)
	expect(await (await page.request.get('/robots.txt')).text()).toContain(
		'Sitemap: http://localhost:8789/sitemap.xml',
	)
})

test('the app takes over a drawn page: nothing drawn again, a video kept, the head kept in step, with no policy violated', async ({
	page,
}) => {
	const violations = await watchViolations(page)
	const messages: string[] = []
	page.on('console', (message) => messages.push(`${message.type()}: ${message.text()}`))
	await steadyRequests(page)
	// The drawing's video, as the page is parsed, before any of the page's own code runs.
	await page.addInitScript(() =>
		document.addEventListener('readystatechange', () => {
			if (document.readyState === 'interactive')
				Object.assign(window, { drawnVideo: document.querySelector('iframe') })
		}),
	)
	await page.goto(`/${stored.page}`)
	await expect.poll(() => appStarted(page)).toBe(true)
	await page.waitForLoadState('networkidle')
	await expect(page.getByText('Words drawn ahead of time')).toBeVisible()
	expect(
		await page.evaluate(() => {
			const drawn: unknown = Reflect.get(window, 'drawnVideo')
			return drawn instanceof HTMLIFrameElement && drawn === document.querySelector('iframe')
		}),
		'the same video, still playing',
	).toBe(true)
	expect(messages.filter((message) => /hydrat/i.test(message))).toEqual([])
	await expect(page).toHaveTitle(`Served page · ${TITLE}`)
	await expect(page.locator('link[rel="canonical"]')).toHaveCount(1)
	await expect(page.locator('meta[property="og:title"]')).toHaveCount(1)
	expect(await violations()).toEqual([])

	// Moving on, the head follows.
	await page
		.getByRole('navigation', { name: 'Main' })
		.getByRole('link', { name: 'A page in code' })
		.click()
	await expect(page).toHaveTitle(TITLE)
	await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
})

test('the app takes over a drawn collection opened at one of its pages, then opens it', async ({
	page,
}) => {
	const messages: string[] = []
	page.on('console', (message) => messages.push(`${message.type()}: ${message.text()}`))
	await page.goto(`/c/${stored.collection}?open=${stored.cards[1]}`)
	await expect.poll(() => appStarted(page)).toBe(true)
	const sheet = page.getByRole('dialog', { name: 'Card number 2' })
	await expect(sheet.getByText('Card 2', { exact: true })).toBeVisible()
	await page.waitForLoadState('networkidle')
	expect(messages.filter((message) => /hydrat/i.test(message))).toEqual([])
})

test('a drawn page the reader scrolled before the app took it over stays where they are', async ({
	page,
	browserName,
}) => {
	// WebKit puts back a page scrolled by a script before it has loaded, and Playwright can't scroll
	// it as a person until then; a person's scroll there is the same check of scrollY.
	test.skip(browserName === 'webkit', "WebKit's own reset of a scroll made by a script")
	await steadyRequests(page)
	// The app's code held back, so the reader can scroll the drawing before the app takes it over.
	let release: ((value: undefined) => void) | undefined
	const held = new Promise<undefined>((resolve) => (release = resolve))
	await page.route('**/assets/*.js', async (route) => {
		await held
		await route.continue()
	})
	// Not waited for to load, which its held code is part of.
	await page.goto(`/${stored.page}`, { waitUntil: 'commit' })
	await expect(page.getByText('Words drawn ahead of time')).toBeVisible()
	await expect(page.getByText('Loading…')).toHaveCount(0)
	// Its styles and fonts in, so its lines are where they stay.
	await page.waitForFunction(() => document.readyState !== 'loading')
	await page.evaluate(() => document.fonts.ready.then(() => undefined))
	// Where the reader is: a line's place in the window.
	const line = page.getByText('Line 20 of the page.')
	const lineTop = () => line.evaluate((element) => element.getBoundingClientRect().top)
	await page.evaluate(() => scrollTo(0, 600))
	expect(await appStarted(page), 'not started yet').toBe(false)
	const place = await lineTop()
	release?.(undefined)
	await expect.poll(() => appStarted(page)).toBe(true)
	await page.waitForLoadState('networkidle')
	expect(await page.evaluate(() => scrollY), 'not moved to the top').toBeGreaterThan(500)
	// Within a pixel: the browser keeps what's in view where it was if the page moves under it.
	expect(Math.abs((await lineTop()) - place), 'the reader’s place').toBeLessThanOrEqual(1)
})

test('the data a drawn page came with is not read again as the app takes it over', async ({
	page,
}) => {
	const reads: string[] = []
	page.on('request', (request) => {
		if (request.url().includes('/trpc/')) reads.push(new URL(request.url()).pathname)
	})
	await page.goto(`/c/${stored.collection}`)
	await expect.poll(() => appStarted(page)).toBe(true)
	await page.waitForLoadState('networkidle')
	expect(reads.join(' ')).not.toMatch(/publicTags\.getBySlug|publicPages\.listByCollection/)
})

test('the data of a drawn page the browser kept is read again as the app takes it over', async ({
	page,
	browserName,
}) => {
	test.skip(browserName === 'webkit', "Playwright's WebKit fetches the page again on Back")
	await page.goto(`/c/${stored.collection}`)
	await expect.poll(() => appStarted(page)).toBe(true)
	await page.goto('/examples/code-page')
	const reads: string[] = []
	page.on('request', (request) => {
		if (request.url().includes('/trpc/')) reads.push(new URL(request.url()).pathname)
	})
	// Back: the browser shows the collection's page as it kept it.
	await page.goBack()
	await expect.poll(() => appStarted(page)).toBe(true)
	await page.waitForLoadState('networkidle')
	expect(reads.join(' ')).toMatch(/publicTags\.getBySlug/)
})

test('a stray closing tag in a drawing leaves nothing outside the app', async ({ page }) => {
	// A part that closes the app's element early, as content gone wrong could.
	const [drawing] = rows(
		sql(`SELECT part_key FROM page_drawings WHERE slug = ${quoted(stored.cards[0] ?? '')};`),
	)
	const key = textOf(drawing, 'part_key')
	putInStorage([{ key, value: `${readFromStorage(key)}</div></div><p>Outside the app</p>` }])
	await page.goto(`/${stored.cards[0]}`)
	await expect.poll(() => appStarted(page)).toBe(true)
	await expect(page.getByText('Outside the app')).toHaveCount(0)
	await expect(page.getByText('Card 1', { exact: true })).toBeVisible()
	expect(
		await page.evaluate(() =>
			[...document.body.children]
				.filter((child) => child.id !== 'app' && child.tagName !== 'SCRIPT')
				.map((child) => child.outerHTML.slice(0, 80)),
		),
	).toEqual([])
})
