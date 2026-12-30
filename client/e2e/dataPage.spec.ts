import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import {
	fakeReplies,
	moveTo,
	Refusal,
	settle,
	steadyRequests,
	useTheme,
	type Json,
} from './helpers'

// The Data page (T-304), as an admin edits the site's title and menu. No check can sign in, so the
// admin's session and the server's answers are faked; api/test/siteData.test.mjs has the server's.

const contact = { title: 'Contact', to: '/examples/code-page' }
const startsWith = { siteTitle: 'Before', mainMenu: [contact] as Json[] }

/** The Data page open, on a server that keeps what's saved and refuses a save made from an older
 * version than it has. */
async function openData(page: Page, themeClass: string | null) {
	const kept = {
		siteTitle: { value: startsWith.siteTitle as Json, version: 1 },
		mainMenu: { value: startsWith.mainMenu as Json, version: 1 },
	}
	const text = (value: Json) =>
		typeof value === 'string' ? value : JSON.stringify(value, null, 2)
	const sent: { id: string; value: Json }[] = []
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'publicSiteData.get': () => ({
			siteTitle: kept.siteTitle.value,
			mainMenu: kept.mainMenu.value,
		}),
		'adminSiteData.list': () => [
			{
				id: 'siteTitle',
				label: 'Site title',
				help: 'What it is for.',
				editedAs: 'text',
				text: text(kept.siteTitle.value),
				version: kept.siteTitle.version,
			},
			{
				id: 'mainMenu',
				label: 'Main menu',
				help: 'How it is written.',
				editedAs: 'json',
				text: text(kept.mainMenu.value),
				version: kept.mainMenu.version,
			},
		],
		'adminSiteData.save': (_, input) => {
			const { id, value, version, newVersion } = input as {
				id: 'siteTitle' | 'mainMenu'
				value: Json
				version: number
				newVersion: number
			}
			if (version !== kept[id].version)
				return new Refusal('CONFLICT', 'This was saved somewhere else after you opened it')
			sent.push({ id, value })
			kept[id] = { value, version: newVersion }
			return { text: text(value), version: newVersion }
		},
	})
	await page.goto('/admin/data')
	await useTheme(page, themeClass)
	const part = (name: string) => page.getByRole('form', { name })
	const title = part('Site title').getByRole('textbox')
	const menu = part('Main menu').getByRole('textbox')
	await expect(title).toHaveValue('Before')
	return {
		sent,
		title,
		menu,
		saveIn: (name: string) => part(name).getByRole('button', { name: /^Sav/ }),
		problemIn: (name: string) => part(name).locator('.sf-variant-danger'),
		savedIn: (name: string) => part(name).getByRole('status'),
		writeMenu: async (written: string) => {
			await menu.click()
			await page.keyboard.press('ControlOrMeta+a')
			await page.keyboard.type(written)
		},
		/** Somebody else saves the title. */
		saveElsewhere: (value: string) =>
			(kept.siteTitle = { value, version: kept.siteTitle.version + 1 }),
	}
}

test('a title saved shows in the tab, and Enter saves it', async ({ page, themeClass }) => {
	const { title, sent, savedIn } = await openData(page, themeClass)
	await title.fill('After')
	await title.press('Enter')
	await expect(savedIn('Site title')).toHaveText('Saved')
	expect(sent).toEqual([{ id: 'siteTitle', value: 'After' }])
	await expect(page).toHaveTitle('After')
	await expect(page.getByRole('contentinfo')).toContainText('After')
})

test('a menu saved shows in the header: a page, a group and another site', async ({
	page,
	themeClass,
}) => {
	const { writeMenu, saveIn, savedIn, menu } = await openData(page, themeClass)
	await page.route('https://example.com/', (route) =>
		route.fulfill({ contentType: 'text/html', body: '<h1>Another site</h1>' }),
	)
	const links = [contact, { title: 'Contact', to: 'https://example.com/' }]
	await writeMenu(JSON.stringify([{ title: 'More', children: links }, ...links]))
	await saveIn('Main menu').click()
	await expect(savedIn('Main menu')).toHaveText('Saved')
	await expect(menu, 'tidied').toContainText('    "title": "More",')

	const nav = page.getByRole('navigation', { name: 'Main' })
	const both = nav.locator('.nav-links').getByRole('link', { name: 'Contact' })
	await expect(both, 'two of one name').toHaveCount(2)
	await nav.getByRole('button', { name: 'More' }).click()
	const inGroup = page.locator('[popover]:popover-open').getByRole('link', { name: 'Contact' })
	await expect(inGroup).toHaveCount(2)
	await inGroup.first().click()
	await expect(page).toHaveURL(/\/examples\/code-page$/)
	await both.last().click()
	await expect(page.getByRole('heading', { name: 'Another site' })).toBeVisible()
})

test('what is wrong is said on a save, then as it changes, until it is right', async ({
	page,
	themeClass,
}) => {
	const { title, menu, writeMenu, saveIn, problemIn, sent } = await openData(page, themeClass)
	const save = saveIn('Main menu')
	const problem = problemIn('Main menu')
	await writeMenu('[\n  { "title": "A" "to": "/a" }\n]')
	await expect(problem, 'not before a save').toHaveCount(0)
	await save.click()
	await expect(problem).toHaveText(
		'Line 2: a comma, or a closing } or ], is missing before this.',
	)
	await expect(menu).toHaveAttribute('aria-invalid', 'true')
	await expect(menu).toHaveAccessibleDescription(/Line 2: a comma/)
	await expect(page.locator('[aria-live]').getByText('Line 2: a comma')).toBeAttached()
	await expect(menu).toContainClass('sf-is-error')
	// Read, but not what a menu takes: still wrong, and it says so with no save.
	await writeMenu('[{ "titel": "A", "to": "/a" }]')
	await expect(problem).toContainText('Item 1 has "titel", which it doesn\'t take.')
	await expect(menu).toHaveAttribute('aria-invalid', 'true')
	await expect(menu).toContainClass('sf-is-error')
	await writeMenu('[]')
	await expect(problem, 'right').toHaveCount(0)
	await expect(menu).not.toHaveAttribute('aria-invalid')
	await expect(menu).not.toContainClass('sf-is-error')
	expect(sent, 'nothing wrong was sent').toEqual([])
	await save.click()
	await expect.poll(() => sent).toEqual([{ id: 'mainMenu', value: [] }])

	await title.fill('')
	await saveIn('Site title').click()
	await expect(problemIn('Site title')).toHaveText('The title is empty.')
	await expect(title).toHaveAttribute('aria-invalid', 'true')
	await title.pressSequentially('A')
	await expect(problemIn('Site title')).toHaveCount(0)
	await expect(title).not.toHaveAttribute('aria-invalid')
})

test('a mistake is marked where it is as it is typed, with its words, until it is right', async ({
	page,
	themeClass,
}) => {
	const { menu, writeMenu, problemIn } = await openData(page, themeClass)
	const marked = menu.locator('[title]')
	await writeMenu('[{ "titel": "A", "to": "/a" }]')
	const wrongName = marked.filter({ hasText: 'titel' })
	await expect(wrongName).toHaveText('"titel"')
	await expect(wrongName).toHaveAttribute('title', 'Item 1 has "titel", which it doesn\'t take.')
	await expect(problemIn('Main menu'), 'said below only on a save').toHaveCount(0)
	// Something missing has no place of its own, so what's before it is marked.
	await writeMenu('[{ "title": "A", "to": "/a" }')
	await expect(marked).toHaveText('}')
	await expect(marked).toHaveAttribute('title', 'Line 1: a ] is missing.')
	await writeMenu('[{ "title": "A", "to": "/a" }]')
	await expect(marked).toHaveCount(0)
})

test('the code box is pressed and dragged from its padding, as an input is', async ({
	page,
	themeClass,
}) => {
	const { menu, writeMenu } = await openData(page, themeClass)
	await writeMenu('[1,\n2,\n3]')
	const box = (await menu.boundingBox())!
	const second = (await menu.getByText('2').boundingBox())!
	const third = (await menu.getByText('3').boundingBox())!
	const edge = box.x + 3
	await page.mouse.click(edge, second.y + second.height / 2)
	await page.keyboard.type('0')
	await expect(menu, 'on the line pressed').toHaveText('[1,\n02,\n3]')

	await page.mouse.move(edge, second.y + second.height / 2)
	await page.mouse.down()
	await page.mouse.move(edge, third.y + third.height / 2, { steps: 3 })
	await page.mouse.up()
	await page.keyboard.type('9')
	await expect(menu, 'the line dragged over').toHaveText('[1,\n93]')
})

test('a line too long for its box scrolls in it, and typing in it stays in sight', async ({
	page,
	themeClass,
}) => {
	await page.setViewportSize({ width: 390, height: 800 })
	const { menu, writeMenu } = await openData(page, themeClass)
	const area = menu.locator('code')
	await writeMenu(JSON.stringify([{ title: 'A long title '.repeat(12), to: '/a' }]))
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
		'the page keeps its width',
	).toBe(390)

	for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowLeft')
	await page.keyboard.type('typed in the middle of the line')
	// How far the cursor is inside what shows, at its nearer side.
	const inside = await area.evaluate((area) => {
		const cursor = getSelection()!.getRangeAt(0).getBoundingClientRect()
		const { left, right } = area.getBoundingClientRect()
		return Math.min(cursor.left - left, right - cursor.right)
	})
	expect(inside).toBeGreaterThanOrEqual(0)
	// Chrome makes code that scrolls a stop for the keyboard: pressed, it's still the box typed in.
	await area.click({ position: { x: 100, y: 10 } })
	await expect(menu).toBeFocused()
	await page.keyboard.type('pressed')
	await expect(menu).toContainText('pressed')
})

test('a title somebody else saved since is asked about, and Cancel keeps both', async ({
	page,
	themeClass,
}) => {
	const { title, saveIn, saveElsewhere, problemIn, savedIn, sent } = await openData(
		page,
		themeClass,
	)
	const question = page.getByRole('dialog', { name: /Save over that version/ })
	await title.fill('Mine')
	saveElsewhere('Theirs')
	// Coming back to the tab reads it again: what's typed stays, and is still made from the old one.
	const read = page.waitForResponse((response) => response.url().includes('adminSiteData.list'))
	await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
	await read
	await saveIn('Site title').click()
	await question.getByRole('button', { name: 'Cancel' }).click()
	await expect(problemIn('Site title')).toHaveText('Not saved. Your changes are still here.')
	await expect(title, 'nothing wrong with what it says').not.toHaveAttribute('aria-invalid')
	await expect(title).toHaveValue('Mine')
	expect(sent).toEqual([])
	await saveIn('Site title').click()
	await question.getByRole('button', { name: 'Save over it' }).click()
	await expect(savedIn('Site title')).toHaveText('Saved')
	expect(sent).toEqual([{ id: 'siteTitle', value: 'Mine' }])
})

test('leaving with a change unsaved asks once, whichever part it is in', async ({
	page,
	themeClass,
}) => {
	const { title, writeMenu, saveIn, savedIn } = await openData(page, themeClass)
	const question = page.getByRole('dialog', { name: 'Leave without saving your changes?' })
	await title.fill('After')
	await writeMenu('[]')
	await moveTo(page, '/examples/code-page')
	await question.getByRole('button', { name: 'Cancel' }).click()
	await settle(page)
	await expect(question).toHaveCount(0)
	await expect(page).toHaveURL(/\/admin\/data$/)
	await saveIn('Site title').click()
	await expect(savedIn('Site title')).toHaveText('Saved')
	await moveTo(page, '/examples/code-page')
	await question.getByRole('button', { name: 'Leave' }).click()
	await expect(page).toHaveURL(/\/examples\/code-page$/)
})

// It opened with the text from before the save, and typed over at once, asked about saving over it.
test('opened again after a save, it has what was saved', async ({ page, themeClass }) => {
	const { title, saveIn, savedIn } = await openData(page, themeClass)
	await title.fill('After')
	await saveIn('Site title').click()
	await expect(savedIn('Site title')).toHaveText('Saved')
	await moveTo(page, '/examples/code-page')
	await expect(page).toHaveURL(/\/examples\/code-page$/)
	// The read held: nothing older shows meanwhile.
	let arrive: (() => void) | undefined
	const held = new Promise<void>((resolve) => (arrive = resolve))
	await page.route(/adminSiteData\.list/, async (route) => {
		await held
		await route.fallback()
	})
	await moveTo(page, '/admin/data')
	await expect(page.getByRole('heading', { name: 'Data', level: 1 })).toBeVisible()
	await settle(page)
	await expect(title).toHaveCount(0)
	arrive?.()
	await expect(title).toHaveValue('After')
})
