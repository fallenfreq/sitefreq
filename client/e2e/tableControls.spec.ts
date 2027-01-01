import type { Locator, Page } from '@playwright/test'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import { appMessages, box, finishFades, near, openTests, settle } from './helpers'

// A table's rows and columns (TableControls.vue): a handle each for the cell pointed at, else the
// cursor's, with a menu, and to drag; a + at two edges; and merging and splitting cells, in the
// toolbar. What each change does to a table is checked in test/tableLines.test.mjs.

test.beforeEach(async ({ page, themeClass }) => {
	await openTests(page, themeClass)
})

const editorOf = (page: Page) => page.locator('.tiptap.page-document')
const table = (page: Page) => editorOf(page).locator('table').first()
const cell = (page: Page, text: string) =>
	editorOf(page).locator('td, th').getByText(text, { exact: true })
const handle = (page: Page, name: 'Row' | 'Column') =>
	page.getByRole('button', { name: new RegExp(`^${name} \\d+ menu$`) })
const menu = (page: Page) => page.locator('.popover-box:popover-open')
const pick = (page: Page, name: string) => menu(page).getByRole('button', { name }).click()
const dropLine = (page: Page) => page.locator('.table-controls .drop-line')

/** Puts this on the page, outside what Undo takes back. */
const setPage = async (page: Page, html: string) => {
	await page.evaluate((html) => {
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.chain()
			.setMeta('addToHistory', false)
			.setContent(html)
			.run()
	}, html)
	await settle(page)
}
const tableOf = (rows: string[][], heads = 1) =>
	`<table>${rows
		.map(
			(row, index) =>
				`<tr>${row
					.map((text) =>
						index < heads ? `<th><p>${text}</p></th>` : `<td><p>${text}</p></td>`,
					)
					.join('')}</tr>`,
		)
		.join('')}</table>`
const LOAVES = [
	['Loaf', 'Price', 'Baked'],
	['Rye', '3', 'Tuesday'],
	['Bagel', '2', 'Daily'],
	['Focaccia', '5', 'Friday'],
]

/** The table's rows as a person reads them, a heading cell's in capitals. */
const rows = (target: Locator) =>
	target.evaluate((el: HTMLTableElement) =>
		[...el.rows].map((row) =>
			[...row.cells]
				.map(({ tagName, innerText }) => {
					const text = innerText.trim()
					return tagName === 'TH' ? text.toUpperCase() : text
				})
				.join(' | '),
		),
	)

/** Puts the cursor in a cell and the pointer over it. */
const goTo = async (page: Page, text: string) => {
	await cell(page, text).click()
	await cell(page, text).hover()
	await settle(page)
}

/** Drags a handle to a point, along its own way, and keeps hold of it. */
const drag = async (page: Page, name: 'Row' | 'Column', to: number) => {
	const from = await box(handle(page, name))
	const start = { x: from.left + from.width / 2, y: from.top + from.height / 2 }
	await page.mouse.move(start.x, start.y)
	await page.mouse.down()
	await page.mouse.move(name === 'Row' ? start.x : to, name === 'Row' ? to : start.y, {
		steps: 8,
	})
}

test('a row and a column each have a menu that changes them, which Undo takes back', async ({
	page,
}) => {
	const problems = appMessages(page, ['error', 'warn'])
	await setPage(page, tableOf(LOAVES))
	const before = await rows(table(page))

	await goTo(page, 'Bagel')
	await expect(handle(page, 'Row')).toHaveAccessibleName('Row 3 menu')
	await handle(page, 'Row').click()
	await pick(page, 'Move up')
	expect(await rows(table(page))).toEqual([
		'LOAF | PRICE | BAKED',
		'Bagel | 2 | Daily',
		'Rye | 3 | Tuesday',
		'Focaccia | 5 | Friday',
	])
	await page.keyboard.press('ControlOrMeta+z')
	expect(await rows(table(page))).toEqual(before)
	// The cursor goes with the row, so typing goes on in it.
	await page.keyboard.press('ControlOrMeta+Shift+z')
	await page.keyboard.type('New ')
	await expect(cell(page, 'New Bagel')).toBeVisible()
	await setPage(page, tableOf(LOAVES))

	await goTo(page, '3')
	await handle(page, 'Column').click()
	await pick(page, 'Delete column')
	expect((await rows(table(page)))[1]).toBe('Rye | Tuesday')
	await page.keyboard.press('ControlOrMeta+z')
	expect(await rows(table(page))).toEqual(before)

	// Only the first has a heading to turn off.
	await goTo(page, 'Rye')
	await handle(page, 'Row').click()
	await expect(menu(page).getByRole('button', { name: 'Heading row' })).toBeHidden()
	await page.keyboard.press('Escape')
	await goTo(page, 'Loaf')
	await handle(page, 'Row').click()
	const heading = menu(page).getByRole('button', { name: 'Heading row' })
	await expect(heading).toHaveAttribute('aria-pressed', 'true')
	await heading.click()
	expect((await rows(table(page)))[0]).toBe('Loaf | Price | Baked')
	expect(problems).toEqual([])
})

test('dragging a handle moves its row or column to the line shown', async ({ page }) => {
	await setPage(page, tableOf(LOAVES))
	await goTo(page, 'Rye')
	const last = await box(cell(page, 'Focaccia').locator('xpath=ancestor::td'))
	await drag(page, 'Row', last.bottom - 2)
	// Only the one dragged shows, and the line is where it lands.
	await expect(handle(page, 'Column')).toBeHidden()
	near((await box(dropLine(page))).top + 1, last.bottom, 'the line, at the end')
	await page.mouse.up()
	expect((await rows(table(page))).map((row) => row.split(' | ')[0])).toEqual([
		'LOAF',
		'Bagel',
		'Focaccia',
		'Rye',
	])
	await expect(dropLine(page)).toBeHidden()

	await goTo(page, 'Baked')
	await drag(page, 'Column', (await box(table(page))).left + 2)
	await page.mouse.up()
	expect((await rows(table(page)))[0]).toBe('BAKED | LOAF | PRICE')

	// Escape leaves everything as it was, the menu shut, and the keys with the text.
	const before = await rows(table(page))
	await goTo(page, 'Rye')
	await drag(page, 'Row', (await box(table(page))).top + 2)
	await page.keyboard.press('Escape')
	await page.mouse.up()
	expect(await rows(table(page))).toEqual(before)
	await expect(menu(page)).toHaveCount(0)
	await expect(editorOf(page)).toBeFocused()
})

test('a drag closes a menu that was open, and another finger has no part in it', async ({
	page,
}) => {
	await setPage(page, tableOf(LOAVES))
	await goTo(page, 'Rye')
	await handle(page, 'Column').click()
	await expect(menu(page)).toBeVisible()
	await drag(page, 'Row', (await box(table(page))).bottom - 2)
	await expect(menu(page)).toHaveCount(0)
	await expect(dropLine(page)).toBeVisible()
	await page.evaluate(() => {
		for (const type of ['pointermove', 'pointerup', 'pointercancel'])
			document.body.dispatchEvent(
				new PointerEvent(type, { bubbles: true, pointerId: 77, clientY: 0 }),
			)
	})
	await expect(dropLine(page)).toBeVisible()
	await page.mouse.up()
	expect((await rows(table(page))).at(-1)).toBe('Rye | 3 | Tuesday')
})

test('a table that changes under a drag takes the drop where it is then', async ({ page }) => {
	await setPage(page, tableOf(LOAVES))
	await goTo(page, 'Focaccia')
	await page.getByRole('button', { name: 'Add a row at the end' }).click()
	await goTo(page, 'Rye')
	await drag(page, 'Row', (await box(table(page))).bottom + 4)
	// Undone meanwhile: the row it was to go below has gone.
	await editorOf(page).evaluate((el) => {
		el.focus({ preventScroll: true })
	})
	await page.keyboard.press('ControlOrMeta+z')
	await expect(table(page).locator('tr')).toHaveCount(4)
	await page.mouse.up()
	expect((await rows(table(page))).at(-1)).toBe('Rye | 3 | Tuesday')
	await goTo(page, 'Bagel')
	await expect(handle(page, 'Row')).toBeVisible()
})

test('a handle held at the edge scrolls a wide table along, and a long one with the page', async ({
	page,
}) => {
	const wide = Array.from({ length: 2 }, (_, row) =>
		Array.from({ length: 30 }, (_, column) => `${row ? 'c' : 'h'}${column}`),
	)
	await setPage(page, `<div data-container class="sl-scroll-x">${tableOf(wide)}</div>`)
	await goTo(page, 'c0')
	const area = await box(editorOf(page).locator('.sl-scroll-x'))
	await drag(page, 'Column', area.right - 4)
	// Held still, it goes on to the table's end.
	const atEnd = () =>
		editorOf(page)
			.locator('.sl-scroll-x')
			.evaluate((el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 1)
	await expect.poll(atEnd, { timeout: 15_000 }).toBe(true)
	await settle(page)
	await page.mouse.up()
	expect((await rows(table(page)))[1]!.split(' | ').at(-1)).toBe('c0')

	const long = Array.from({ length: 60 }, (_, row) => [`r${row}`])
	await setPage(page, `${tableOf(long, 0)}<p>After</p>`)
	await page.evaluate(() => window.scrollTo(0, 0))
	await goTo(page, 'r1')
	await drag(page, 'Row', page.viewportSize()!.height - 4)
	await expect
		.poll(async () => (await box(table(page))).bottom, { timeout: 15_000 })
		.toBeLessThan(page.viewportSize()!.height)
	await settle(page)
	await page.mouse.up()
	expect((await rows(table(page))).at(-1)).toBe('r1')
})

test('rows selected together are acted on together, and stay selected when moved', async ({
	page,
}) => {
	await setPage(page, tableOf(LOAVES))
	const [first, last] = [await box(cell(page, 'Rye')), await box(cell(page, '2'))]
	await page.mouse.move(first.left + 4, first.top + 8)
	await page.mouse.down()
	await page.mouse.move(last.left + 4, last.top + 8, { steps: 8 })
	await page.mouse.up()
	await cell(page, 'Bagel').hover()
	await handle(page, 'Row').click()
	await expect(menu(page).getByRole('button', { name: 'Delete 2 rows' })).toBeVisible()
	await pick(page, 'Move down')
	expect((await rows(table(page))).map((row) => row.split(' | ')[0])).toEqual([
		'LOAF',
		'Focaccia',
		'Rye',
		'Bagel',
	])
	await expect(table(page).locator('.selectedCell')).toHaveCount(6)
})

test('a + adds a column or a row at the end', async ({ page }) => {
	await setPage(page, tableOf([['One']], 0))
	await goTo(page, 'One')
	await page.getByRole('button', { name: 'Add a column at the end' }).click()
	await page.keyboard.type('Two')
	await page.getByRole('button', { name: 'Add a row at the end' }).click()
	await page.keyboard.type('Three')
	expect(await rows(table(page))).toEqual(['One | Two', 'Three | '])
})

test('cells are merged and split from the toolbar, which offers each only when it can', async ({
	page,
}) => {
	await setPage(page, tableOf(LOAVES))
	const toolbar = page.locator('.floating-toolbar')
	const merge = toolbar.getByRole('button', { name: 'Merge cells' })
	const split = toolbar.getByRole('button', { name: 'Split cell' })
	await goTo(page, 'Loaf')
	await expect(toolbar).toBeVisible()
	await expect(merge).toBeHidden()
	await expect(split).toBeHidden()

	const [from, to] = [await box(cell(page, 'Loaf')), await box(cell(page, 'Rye'))]
	await page.mouse.move(from.left + 4, from.top + 8)
	await page.mouse.down()
	await page.mouse.move(to.left + 4, to.top + 8, { steps: 8 })
	await page.mouse.up()
	await merge.click()
	await expect(merge).toBeHidden()
	await expect(table(page).locator('th[rowspan="2"]')).toContainText('LoafRye')

	// The heading stays in its row: below it, the cell split off is an ordinary one.
	await split.click()
	await expect(split).toBeHidden()
	await expect(table(page).locator('tr').nth(1).locator('th')).toHaveCount(0)
	await expect(table(page).locator('tr').nth(1).locator('td')).toHaveCount(3)
	await page.keyboard.press('ControlOrMeta+z')
	await page.keyboard.press('ControlOrMeta+z')
	expect((await rows(table(page)))[1]).toBe('Rye | 3 | Tuesday')
})

// All of one row's cells merged with the row before's: Chrome gives the first no height.
test('rows merged whole have one handle, and adding below them goes below', async ({ page }) => {
	await setPage(
		page,
		'<table><tr><td><p>Top</p></td><td><p>1</p></td></tr>'
			+ '<tr><td rowspan="2"><p>Both</p></td><td rowspan="2"><p>2</p></td></tr><tr></tr>'
			+ '<tr><td><p>End</p></td><td><p>3</p></td></tr></table>',
	)
	await cell(page, 'Both').click()
	await page.mouse.move(0, 0)
	await expect(handle(page, 'Row')).toHaveAccessibleName('Row 2 menu')
	await cell(page, 'End').hover()
	await expect(handle(page, 'Row')).toHaveAccessibleName('Row 3 menu')
	await cell(page, 'Both').hover()
	await expect(handle(page, 'Row')).toHaveAccessibleName('Row 2 menu')
	await handle(page, 'Row').click()
	await expect(menu(page).getByRole('button', { name: 'Delete row' })).toBeVisible()
	await pick(page, 'Add row below')
	await page.keyboard.type('Between')
	const [both, between, end] = await Promise.all(
		['Both', 'Between', 'End'].map((text) => box(cell(page, text))),
	)
	expect(between!.top).toBeGreaterThan(both!.bottom)
	expect(end!.top).toBeGreaterThan(between!.bottom)
})

test("a handle's tooltip is beside it, and goes with it", async ({ page }) => {
	const above = '<p>line</p>'.repeat(6)
	await setPage(page, `${above}${tableOf([['A wide cell '.repeat(6), 'b']], 0)}`)
	await goTo(page, 'b')
	await editorOf(page).locator('td').first().hover()
	await handle(page, 'Column').hover()
	const tooltip = page.locator('.tooltip-popup:popover-open')
	await expect(tooltip).toHaveText('Column menu, or drag to move')
	await finishFades(page)
	const [bar, shown] = [await box(handle(page, 'Column')), await box(tooltip)]
	near((shown.left + shown.right) / 2, (bar.left + bar.right) / 2, 'centred on the handle')
	expect(shown.top).toBeGreaterThan(bar.bottom)

	// The table goes from under the pointer, and the cursor to another: nothing's left showing.
	await setPage(page, `${above}${above}${tableOf(LOAVES)}`)
	await page.evaluate(() => {
		const editor =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
		editor.chain().focus('end').run()
	})
	await expect(tooltip).toHaveCount(0)
	await expect(page.locator('.table-controls > .sf-on-targeted')).toHaveCount(0)
})

test('the keys alone reach every control and come back to the text', async ({
	page,
	browserName,
}) => {
	await setPage(page, tableOf(LOAVES))
	await cell(page, 'Bagel').click()
	await page.mouse.move(0, 0)
	await page.keyboard.press('Alt+F10')
	await expect(handle(page, 'Row')).toBeFocused()
	await page.keyboard.press('Enter')
	await expect(menu(page)).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(menu(page)).toHaveCount(0)
	await expect(editorOf(page)).toBeFocused()

	await page.keyboard.press('Alt+F10')
	await page.keyboard.press('Enter')
	await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
	await page.keyboard.press('Enter')
	expect((await rows(table(page)))[2]).toBe(' |  | ')
	await page.keyboard.type('Typed')
	expect((await rows(table(page)))[2]).toBe('Typed |  | ')
})

test('the keys stay with a handle whose row scrolls off the screen', async ({ page }) => {
	const long = Array.from({ length: 80 }, (_, row) => [`r${row}`])
	await setPage(page, tableOf(long, 0))
	await cell(page, 'r2').click()
	await page.mouse.move(0, 0)
	await page.keyboard.press('Alt+F10')
	await expect(handle(page, 'Row')).toBeFocused()
	await page.evaluate(() => window.scrollBy(0, innerHeight))
	await settle(page)
	await expect(handle(page, 'Row')).toBeFocused()
	await page.keyboard.press('Escape')
	await expect(editorOf(page)).toBeFocused()
})

test("a tall row's menu opens on the screen, beside its handle", async ({ page }) => {
	const tall = `<table><tr><td><p>Top</p></td></tr><tr><td><p>Tall</p>${'<p>line</p>'.repeat(40)}</td></tr></table>`
	await setPage(page, tall)
	await goTo(page, 'Tall')
	await handle(page, 'Row').click({ position: { x: 2, y: 20 } })
	await finishFades(page)
	const [bar, opened] = [await box(handle(page, 'Row')), await box(menu(page))]
	expect(opened.left).toBeGreaterThan(bar.right)
	expect(opened.top).toBeGreaterThanOrEqual(0)
	expect(opened.bottom).toBeLessThanOrEqual(page.viewportSize()!.height)
})

test('in a table in a table, the controls are for the one pointed at', async ({ page }) => {
	await setPage(
		page,
		`<table><tr><td><p>Outer</p></td><td>${tableOf([['In one', 'In two']], 0)}<p>Under</p></td></tr></table>`,
	)
	await goTo(page, 'In two')
	await expect(handle(page, 'Column')).toHaveAccessibleName('Column 2 menu')
	await handle(page, 'Column').click()
	await pick(page, 'Delete column')
	await expect(cell(page, 'In two')).toHaveCount(0)
	await expect(cell(page, 'In one')).toBeVisible()
	await goTo(page, 'Outer')
	const [bar, outer] = [await box(handle(page, 'Row')), await box(table(page))]
	near(bar.top - 4, outer.top, "the outer row's handle, a little in from its top")
})

test("the block's handle moves the table, not a row or a cell", async ({ page }) => {
	await setPage(page, `<p>Before</p>${tableOf(LOAVES)}`)
	await goTo(page, 'Rye')
	const toolbar = page.locator('.floating-toolbar')
	const slot = toolbar.locator('.toolbar-slot')
	await expect(slot).toBeVisible()
	const crumb = (name: string) => page.locator('.node-path').getByText(name, { exact: true })
	for (const name of ['tableRow', 'tableCell']) {
		await crumb(name).click()
		await expect(toolbar).toBeVisible()
		await expect(slot, name).toBeHidden()
	}
	await crumb('table').click()
	await expect(slot).toBeVisible()
})

// Scrolled to its end, a table's edge and its box's can be a part of a pixel apart, at some widths.
test('the + for a column shows at the end of a wide table, however wide the window', async ({
	page,
}) => {
	const wide = [Array.from({ length: 33 }, (_, column) => `c${column} x`)]
	await setPage(
		page,
		`${'<p>line</p>'.repeat(4)}<div data-container class="sl-scroll-x">${tableOf(wide, 0)}</div>`,
	)
	for (const width of [1100, 1107, 1113, 1121]) {
		await page.setViewportSize({ width, height: 900 })
		await cell(page, 'c0 x').click()
		await editorOf(page)
			.locator('.sl-scroll-x')
			.evaluate((el) => {
				el.scrollTo(el.scrollWidth, 0)
			})
		await cell(page, 'c32 x').hover()
		const add = page.getByRole('button', { name: 'Add a column at the end' })
		await expect.soft(add, `${width}px`).toBeVisible()
	}
})

test.describe('by touch', () => {
	test.use({ hasTouch: true })
	test("the controls are for the cursor's cell, and a tap on a handle opens its menu", async ({
		page,
	}) => {
		await setPage(page, tableOf(LOAVES))
		await cell(page, 'Bagel').tap()
		await expect(handle(page, 'Row')).toHaveAccessibleName('Row 3 menu')
		await handle(page, 'Row').tap()
		await menu(page).getByRole('button', { name: 'Duplicate' }).tap()
		expect(await rows(table(page))).toHaveLength(5)
	})
})

test.describe('in high contrast', () => {
	test.use({ forcedColors: 'active' })
	test('the handles show, and the line where a row lands', async ({ page }) => {
		await setPage(page, tableOf(LOAVES))
		await goTo(page, 'Rye')
		await finishFades(page)
		const isSeen = (target: Locator) =>
			target.evaluate((el) => {
				const probe = document.createElement('div')
				probe.style.cssText = 'forced-color-adjust: none; color: Canvas'
				document.body.append(probe)
				const background = getComputedStyle(probe).color
				probe.remove()
				const { borderTopColor, borderTopWidth } = getComputedStyle(el)
				return parseFloat(borderTopWidth) > 0 && borderTopColor !== background
			})
		expect(await isSeen(handle(page, 'Row'))).toBe(true)
		await drag(page, 'Row', (await box(table(page))).bottom)
		expect(await isSeen(dropLine(page))).toBe(true)
		await page.mouse.up()
	})
})
