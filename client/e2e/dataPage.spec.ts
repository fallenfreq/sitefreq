import type { Locator, Page } from '@playwright/test'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import {
	box,
	css,
	fakeReplies,
	moveTo,
	Refusal,
	settle,
	sidewaysScrollIn,
	steadyRequests,
	useTheme,
	type Json,
} from './helpers'

// The Data page (T-304), as an admin edits the site's title and menu. No check can sign in, so the
// admin's session and the server's answers are faked; api/test/siteData.test.mjs has the server's.

const contact = { title: 'Contact', to: '/examples/code-page' }
const startsWith = { siteTitle: 'Before', mainMenu: [contact] as Json[] }
const logo = {
	pictureId: '3f2b8c1e-0000-4000-8000-000000000201',
	name: 'logo.svg',
	description: '',
	bytes: 200,
	width: 120,
	height: 24,
	createdAt: new Date('2026-12-20T12:00:00Z'),
}

/** The Data page open, on a server that keeps what's saved and refuses a save made from an older
 * version than it has. */
async function openData(page: Page, themeClass: string | null) {
	const kept = {
		siteTitle: { value: startsWith.siteTitle as Json, version: 1 },
		mainMenu: { value: startsWith.mainMenu as Json, version: 1 },
		siteLogo: { value: null as Json, version: 0 },
	}
	const text = (value: Json) =>
		typeof value === 'string' ? value : JSON.stringify(value, null, 2)
	const sent: { id: string; value: Json }[] = []
	const added = new Map<string, { type: Json; value: Json; version: number }>()
	const settingUses: Json[] = []
	const listed = (id: string) => {
		const { type, value, version } = added.get(id)!
		return {
			id,
			label: id,
			help: null,
			type: JSON.stringify(type, null, 2),
			editedAs: typeof value === 'string' ? 'text' : 'json',
			text: text(value),
			version,
		}
	}
	await steadyRequests(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'publicSiteData.get': () =>
			JSON.stringify({
				siteTitle: kept.siteTitle.value,
				mainMenu: kept.mainMenu.value,
				siteLogo: kept.siteLogo.value,
				...Object.fromEntries([...added].map(([id, { value }]) => [id, value])),
			}),
		'adminSiteData.list': () => [
			{
				id: 'siteTitle',
				label: 'Site title',
				help: 'What it is for.',
				type: null,
				editedAs: 'text',
				text: text(kept.siteTitle.value),
				version: kept.siteTitle.version,
			},
			{
				id: 'mainMenu',
				label: 'Main menu',
				help: 'How it is written.',
				type: null,
				editedAs: 'json',
				text: text(kept.mainMenu.value),
				version: kept.mainMenu.version,
			},
			{
				id: 'siteLogo',
				label: 'Logo',
				help: 'Shown in the header.',
				type: null,
				editedAs: 'picture',
				text: (kept.siteLogo.value as string | null) ?? '',
				version: kept.siteLogo.version,
			},
			...[...added.keys()].map(listed),
		],
		'adminSiteData.settingUses': () => settingUses,
		'adminSiteData.add': (_, input) => {
			const { id, type, value } = input as { id: string; type: string; value: string }
			if (added.has(id))
				return new Refusal('CONFLICT', `There's already an entry called ${id}.`)
			added.set(id, { type: JSON.parse(type), value: JSON.parse(value), version: 1 })
			return listed(id)
		},
		'adminSiteData.saveAdded': (_, input) => {
			const { id, type, value, newVersion } = input as {
				id: string
				type: string
				value: string
				newVersion: number
			}
			added.set(id, {
				type: JSON.parse(type),
				value: JSON.parse(value),
				version: newVersion,
			})
			return listed(id)
		},
		'adminSiteData.delete': (_, input) => {
			const { id } = input as { id: string }
			if (id === 'used')
				return new Refusal('BAD_REQUEST', 'Pages use used: “About”. Take it off them.')
			added.delete(id)
			return { id }
		},
		'adminSiteData.save': (_, input) => {
			const { id, version, newVersion, ...sentAs } = input as {
				id: 'siteTitle' | 'mainMenu' | 'siteLogo'
				value: string
				version: number
				newVersion: number
			}
			if (version !== kept[id].version)
				return new Refusal('CONFLICT', 'This was saved somewhere else after you opened it')
			const value: Json = JSON.parse(sentAs.value)
			sent.push({ id, value })
			kept[id] = { value, version: newVersion }
			return {
				text: id === 'siteLogo' ? ((value as string | null) ?? '') : text(value),
				version: newVersion,
			}
		},
		'adminPictures.list': { pictures: [logo], next: null },
	})
	await page.route('**/uploads/*', (route) =>
		route.fulfill({
			contentType: 'image/svg+xml',
			body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 24"><rect width="120" height="24" fill="teal"/></svg>',
		}),
	)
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
		added,
		settingUses,
		part,
		/** Writes over what's in a code box. */
		writeIn: async (name: string, box: string, written: string) => {
			await part(name).getByRole('textbox', { name: box }).click()
			await page.keyboard.press('ControlOrMeta+a')
			await page.keyboard.type(written)
		},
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

test("a logo picked and saved is the header's link home, named by the title; removed, the title is back", async ({
	page,
	themeClass,
}) => {
	const { part, saveIn, savedIn, sent } = await openData(page, themeClass)
	const field = part('Logo')
	const nav = page.getByRole('navigation', { name: 'Main' })
	await expect(field.getByText('No picture')).toBeVisible()
	await field.getByRole('button', { name: 'Your pictures' }).click()
	const sheet = page.getByRole('dialog', { name: 'Your pictures' })
	await sheet.getByRole('button', { name: 'logo.svg' }).click()
	await expect(sheet).toBeHidden()
	await expect(field.getByRole('img', { name: 'The picture chosen' })).toBeVisible()
	await saveIn('Logo').click()
	await expect(savedIn('Logo')).toHaveText('Saved')
	const address = `/uploads/${logo.pictureId}`
	expect(sent).toEqual([{ id: 'siteLogo', value: address }])
	const home = nav.getByRole('link', { name: 'Before' })
	await expect(home.getByRole('img', { name: 'Before' })).toHaveAttribute('src', address)
	// One height, as wide as its shape.
	expect(await box(home.getByRole('img'))).toMatchObject({ height: 32, width: 160 })

	await field.getByRole('button', { name: 'Remove' }).click()
	await expect(field.getByText('No picture')).toBeVisible()
	await expect(field.getByRole('button', { name: 'Choose a picture' })).toBeFocused()
	await saveIn('Logo').click()
	await expect(savedIn('Logo')).toHaveText('Saved')
	expect(sent.at(-1)).toEqual({ id: 'siteLogo', value: null })
	await expect(home).toHaveText('Before')
	await expect(home.getByRole('img')).toHaveCount(0)
})

test('what is wrong is said on a save, then as it changes, until it is right', async ({
	page,
	themeClass,
}) => {
	const { title, menu, writeMenu, saveIn, problemIn, sent } = await openData(page, themeClass)
	const save = saveIn('Main menu')
	const problem = problemIn('Main menu')
	// The frame stands for what's typed in it, so it has the look.
	const frame = page.getByRole('form', { name: 'Main menu' }).locator('.sf-content-frame')
	await writeMenu('[\n  { "title": "A" "to": "/a" }\n]')
	await expect(problem, 'not before a save').toHaveCount(0)
	await save.click()
	await expect(problem).toHaveText(
		'Line 2: a comma, or a closing } or ], is missing before this.',
	)
	await expect(menu).toHaveAttribute('aria-invalid', 'true')
	await expect(menu).toHaveAccessibleDescription(/Line 2: a comma/)
	await expect(page.locator('[aria-live]').getByText('Line 2: a comma')).toBeAttached()
	await expect(frame).toContainClass('sf-is-error')
	// Read, but not what a menu takes: still wrong, and it says so with no save.
	await writeMenu('[{ "titel": "A", "to": "/a" }]')
	await expect(problem).toContainText('Item 1 has "titel", which it doesn\'t take.')
	await expect(menu).toHaveAttribute('aria-invalid', 'true')
	await expect(frame).toContainClass('sf-is-error')
	await writeMenu('[]')
	await expect(problem, 'right').toHaveCount(0)
	await expect(menu).not.toHaveAttribute('aria-invalid')
	await expect(frame).not.toContainClass('sf-is-error')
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

test('a long value scrolls in its box, so its Save stays near', async ({ page, themeClass }) => {
	const { menu, writeMenu, saveIn } = await openData(page, themeClass)
	await writeMenu('[]')
	await menu.evaluate((el) => {
		const { editor } = el as HTMLElement & { editor: any }
		editor.commands.insertContent('\n'.repeat(80))
	})
	await settle(page)
	const { y, height } = (await menu.boundingBox())!
	expect(height).toBeLessThanOrEqual(page.viewportSize()!.height / 2)
	const lastLine = await menu.evaluate((el) => {
		const { view, state } = (el as TiptapEditorHTMLElement).editor!
		return view.coordsAtPos(state.doc.content.size - 1).bottom
	})
	expect(lastLine, 'its last line is below the box, to scroll to').toBeGreaterThan(y + height)
	await saveIn('Main menu').scrollIntoViewIfNeeded()
	await expect(menu).toBeInViewport()
})

test('a line too long for its box scrolls in it, and typing in it stays in sight', async ({
	page,
	themeClass,
}) => {
	await page.setViewportSize({ width: 390, height: 800 })
	const { menu, writeMenu } = await openData(page, themeClass)
	await writeMenu(JSON.stringify([{ title: 'A long title '.repeat(12), to: '/a' }]))
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
		'the page keeps its width',
	).toBe(390)

	for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowLeft')
	await page.keyboard.type('typed in the middle of the line')
	// What's drawn where the cursor is: the code, in sight in its box, not the numbers in front of it.
	const there = await menu.evaluate((box) => {
		const { left, top, bottom } = getSelection()!.getRangeAt(0).getBoundingClientRect()
		const at = document.elementFromPoint(left + 1, (top + bottom) / 2)
		if (!at || !box.contains(at)) return 'out of sight'
		return at.closest('[aria-hidden="true"]') ? 'under the numbers' : 'in sight'
	})
	expect(there).toBe('in sight')
	// Chrome makes code that scrolls a stop for the keyboard: pressed, it's still the box typed in.
	await menu.click({ position: { x: 60, y: 20 } })
	await expect(menu).toBeFocused()
	await page.keyboard.type('pressed')
	await expect(menu).toContainText('pressed')
})

test('what is cut off in a field fades, and its box never does', async ({ page, themeClass }) => {
	const { title, menu, writeMenu } = await openData(page, themeClass)
	const fade = (area: Locator) => css(area, 'mask-image')
	const boxOf = (area: Locator) => area.locator('xpath=ancestor::*[contains(@class, "sf-")][1]')
	// Where it's scrolled to is known once the browser says so, which can be some frames later.
	const fadeAt = async (area: Locator, side: 'scrollLeft' | 'scrollTop', to: number) => {
		await area.evaluate(
			(area, [side, to]) =>
				new Promise<void>((scrolled) => {
					const from = area[side]
					area.addEventListener('scroll', () => scrolled(), { once: true })
					area[side] = to
					if (area[side] === from) scrolled()
				}),
			[side, to] as const,
		)
		await settle(page)
		return fade(area)
	}
	const fadesAtEachEnd = async (area: Locator, side: 'scrollLeft' | 'scrollTop') => {
		await fadeAt(area, side, 0)
		const atEnd = await fadeAt(area, side, 1e5)
		const atStart = await fadeAt(area, side, 0)
		expect(atEnd, 'more before it').not.toBe('none')
		expect(atStart, 'more after it').not.toBe('none')
		expect(atStart).not.toBe(atEnd)
	}

	await expect.poll(() => fade(title), 'it all fits').toBe('none')
	await title.fill('A long title '.repeat(20))
	await fadesAtEachEnd(title, 'scrollLeft')
	expect(await fade(boxOf(title))).toBe('none')

	// A code box fades its code at the edges where there's more too, unless its scrollbars are chosen
	// instead: then its code there is drawn at full strength, as nothing out to the box is faded.
	await writeMenu(`[\n${`"${'A long line '.repeat(12)}",\n`.repeat(25)}2]`)
	await menu.evaluate((box) =>
		(box as TiptapEditorHTMLElement).editor!.chain().setTextSelection(1).scrollIntoView().run(),
	)
	await settle(page)
	// Where the code is cut off: the edges of the box in it that scrolls.
	await menu.scrollIntoViewIfNeeded()
	const area = await sidewaysScrollIn(menu)
	expect(area, 'its code scrolls').not.toBeNull()
	const fadedAtEdges = () =>
		menu.evaluate((box, { left, right, top, bottom }) => {
			const { view, state } = (box as TiptapEditorHTMLElement).editor!
			const lineEnd = view.coordsAtPos(state.doc.textContent.indexOf('",') + 1)
			const lastLine = view.coordsAtPos(state.doc.content.size - 1)
			if (lineEnd.right <= right || lastLine.bottom <= bottom) return 'all of it shows'
			const middle = (top + bottom) / 2
			// A mask fades where it's less than opaque: a colour in it with an alpha below 1.
			const fades = (mask: string) =>
				mask.includes('transparent')
				|| [...mask.matchAll(/(?:rgba?|color)\(([^()]*)\)/g)].some(([, inner = '']) => {
					const alpha = inner.includes('/') ? inner.split('/')[1] : inner.split(',')[3]
					if (alpha === undefined) return false
					return alpha.trim().endsWith('%')
						? parseFloat(alpha) < 100
						: parseFloat(alpha) < 1
				})
			return [
				document.elementFromPoint(right - 10, middle),
				document.elementFromPoint((left + right) / 2, bottom - 10),
			].map((edge) => {
				if (!edge || !box.contains(edge)) return 'not the code'
				for (
					let at: Element | null = edge;
					at && at !== box.parentElement;
					at = at.parentElement
				)
					if (fades(getComputedStyle(at).maskImage)) return 'faded'
				return 'full strength'
			})
		}, area!)
	expect(await fadedAtEdges(), 'the right and the bottom').toEqual(['faded', 'faded'])
	await page.getByRole('button', { name: 'Code options' }).click()
	await page.getByRole('button', { name: 'Show scrollbars' }).click()
	await page.keyboard.press('Escape')
	await settle(page)
	expect(await fadedAtEdges(), 'with its scrollbars shown').toEqual([
		'full strength',
		'full strength',
	])
})

test('a text field is pressed and dragged from its very edge', async ({ page, themeClass }) => {
	const { title } = await openData(page, themeClass)
	await title.fill('Words')
	await title.blur()
	const { left, right, top, bottom } = await box(title)
	const middle = (top + bottom) / 2
	await page.mouse.move(right - 2, middle)
	await page.mouse.down()
	await page.mouse.move(left + 2, middle, { steps: 5 })
	await page.mouse.up()
	await page.keyboard.type('Others')
	await expect(title).toHaveValue('Others')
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

test('Esc on a question over code in full screen closes only the question', async ({
	page,
	themeClass,
}) => {
	const { writeMenu } = await openData(page, themeClass)
	await writeMenu('[]')
	await page.getByRole('button', { name: 'Full screen', exact: true }).first().click()
	const code = page.getByRole('dialog', { name: 'Main menu' })
	await expect(code).toBeVisible()
	await moveTo(page, '/examples/code-page')
	const question = page.getByRole('dialog', { name: 'Leave without saving your changes?' })
	await expect(question).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(question).toBeHidden()
	await expect(code).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(code).toBeHidden()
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

// Entries an admin adds (T-316).

test('an entry is added as text, given a type of its own, and saved by it', async ({
	page,
	themeClass,
}) => {
	const { added, part, writeIn, saveIn, savedIn } = await openData(page, themeClass)
	const name = part('Add an entry').getByRole('textbox', { name: 'Name' })
	await name.fill('Company')
	await name.press('Enter')
	await expect(part('Add an entry').locator('.sf-variant-danger')).toContainText('small letters')
	expect(added.size, 'nothing wrong was sent').toBe(0)
	await name.fill('company')
	await name.press('Enter')
	const company = part('company')
	await expect(company.getByRole('textbox', { name: 'Value' })).toHaveValue('')
	await expect(name).toHaveValue('')

	const type = {
		type: 'object',
		properties: { phone: { type: 'string' } },
		required: ['phone'],
	}
	await writeIn('company', 'Type', JSON.stringify(type))
	// No longer text, so its value is JSON.
	await writeIn('company', 'Value', '{ "fone": "1" }')
	await saveIn('company').click()
	await expect(company.locator('.sf-variant-danger').first()).toContainText(
		'required property "phone"',
	)
	expect(added.get('company')?.version).toBe(1)
	await writeIn('company', 'Value', '{ "phone": "01234" }')
	await saveIn('company').click()
	await expect(savedIn('company')).toHaveText('Saved')
	expect(added.get('company')).toEqual({ type, value: { phone: '01234' }, version: 2 })
	await expect(company).toContainText('In a page: {{company.phone}}')
})

test('a type that is not one is said and marked where it is', async ({ page, themeClass }) => {
	const { added, part, writeIn, saveIn } = await openData(page, themeClass)
	await part('Add an entry').getByRole('textbox', { name: 'Name' }).fill('hours')
	await part('Add an entry').getByRole('button', { name: 'Add' }).click()
	await expect(part('hours')).toBeVisible()
	await writeIn('hours', 'Type', '{ "type": "strng" }')
	await saveIn('hours').click()
	const type = part('hours').getByRole('textbox', { name: 'Type' })
	await expect(type).toHaveAttribute('aria-invalid', 'true')
	await expect(type.locator('[title]').first()).toHaveText('"strng"')
	expect(added.get('hours')?.version, 'not saved').toBe(1)
})

test('an entry is deleted once asked, and one pages use stays, saying which', async ({
	page,
	themeClass,
}) => {
	const { part } = await openData(page, themeClass)
	const add = async (name: string) => {
		await part('Add an entry').getByRole('textbox', { name: 'Name' }).fill(name)
		await part('Add an entry').getByRole('button', { name: 'Add' }).click()
		await expect(part(name)).toBeVisible()
	}
	const remove = async (name: string) => {
		await part(name).getByRole('button', { name: 'Delete' }).click()
		await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
	}
	await add('spare')
	await add('used')
	await remove('spare')
	await expect(part('spare')).toHaveCount(0)
	await remove('used')
	await expect(part('used').getByRole('alert')).toContainText('Pages use used: “About”.')
})

// The Columns block's `columns` takes 2, 3 or 4 (client/src/components/layout/LayoutColumns.vue).
test("a value a block's setting can't show is said as it's written, with its pages, and still saves", async ({
	page,
	themeClass,
}) => {
	const { added, settingUses, part, writeIn, saveIn, savedIn } = await openData(page, themeClass)
	const columns = '13c6b633-ee82-4bc9-951d-fc52b933eec9'
	settingUses.push({
		path: 'home',
		component: columns,
		setting: 'columns',
		pages: '“Home”, “About”',
	})
	added.set('home', { type: {}, value: { a: 1 }, version: 1 })
	await page.reload()
	await useTheme(page, themeClass)
	await expect(part('home')).toContainText('In a block’s setting: {{home}}')
	await writeIn('home', 'Value', '9')
	const warning = part('home').getByText(
		"<layout-columns> on “Home”, “About” can't show this: columns is 9: it takes 2, 3 or 4.",
	)
	await expect(warning).toBeVisible()
	await saveIn('home').click()
	await expect(savedIn('home').filter({ hasText: 'Saved' })).toBeVisible()
	expect(added.get('home')!.value).toBe(9)
	await writeIn('home', 'Value', '3')
	await expect(warning).toHaveCount(0)
})

test.describe('in high contrast', () => {
	test.use({ forcedColors: 'active' })

	test('a text field shows it has focus with a ring', async ({
		page,
		themeClass,
		browserName,
	}) => {
		test.skip(browserName === 'webkit', 'Safari has no high contrast of its own')
		const { title } = await openData(page, themeClass)
		const ring = () => css(title, 'outline-style')
		expect(await ring()).toBe('none')
		await title.focus()
		expect(await ring()).toBe('solid')
	})
})
