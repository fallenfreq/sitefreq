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
			if (JSON.stringify(value).includes('titel'))
				return new Refusal('BAD_REQUEST', 'Item 1 has "titel", which it doesn\'t take.')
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
		problemIn: (name: string) => part(name).getByRole('alert'),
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
	await expect(page.locator('.app-footer')).toContainText('After')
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

test('a menu that cannot be read, or that the server refuses, says where and changes nothing', async ({
	page,
	themeClass,
}) => {
	const { writeMenu, saveIn, problemIn, sent } = await openData(page, themeClass)
	const nav = page.getByRole('navigation', { name: 'Main' })
	const save = saveIn('Main menu')
	const problem = problemIn('Main menu')
	await writeMenu('[\n  { "title": "A" "to": "/a" }\n]')
	await save.click()
	await expect(problem).toHaveText(
		'Line 2: a comma, or a closing } or ], is missing before this.',
	)
	expect(sent).toEqual([])
	await writeMenu('[{ "titel": "A", "to": "/a" }]')
	await expect(problem, 'edited since').toHaveCount(0)
	await save.click()
	await expect(problem).toHaveText('Item 1 has "titel", which it doesn\'t take.')
	await expect(nav.getByRole('link', { name: 'A', exact: true })).toHaveCount(0)
	// Still there to put right.
	await writeMenu('[]')
	await save.click()
	await expect.poll(() => sent).toEqual([{ id: 'mainMenu', value: [] }])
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
