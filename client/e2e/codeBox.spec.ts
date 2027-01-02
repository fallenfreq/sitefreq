import type { Locator, Page } from '@playwright/test'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import {
	codeView,
	finishFades,
	openCodeView,
	openTests,
	selectBlock,
	setPage,
	settle,
	sidewaysScrollIn,
} from './helpers'

// The code box (CodeBox.vue, CodeField.vue), in the Style box and the code view: numbered lines, lines
// that wrap or scroll, and full screen (docs/editor.md, "The code box").

test.beforeEach(async ({ page, themeClass }) => {
	await openTests(page, themeClass)
})

const panel = (page: Page) => page.locator('.toolbar-panel:popover-open')
const style = (page: Page) => page.getByRole('textbox', { name: 'Style', exact: true })

async function openStyle(page: Page, css = 'color: red') {
	await setPage(page, `<p id="styled" style="${css}">Styled</p>`)
	await selectBlock(page, 'styled')
	await page
		.locator('.floating-toolbar')
		.getByRole('button', { name: /^Attributes/ })
		.click()
	await expect(style(page)).toContainText('color')
}

/** Each line's number, with whether it's on the line it numbers. */
const numbers = (box: Locator) =>
	box.evaluate((box) => {
		const { view, state } = (box as TiptapEditorHTMLElement).editor!
		let from = 1
		const starts = state.doc.textContent.split('\n').map((line) => {
			const at = from
			from += line.length + 1
			return view.coordsAtPos(at, 1)
		})
		return [...box.querySelectorAll<HTMLElement>('[data-line]')].map((numbered, i) => {
			const { top, bottom } = numbered.getBoundingClientRect()
			const { top: lineTop, bottom: lineBottom } = starts[i]!
			const isOnItsLine = Math.max(top, lineTop) < Math.min(bottom, lineBottom)
			return `${numbered.dataset['line']} ${isOnItsLine ? 'on its line' : 'elsewhere'}`
		})
	})
const allRight = (count: number) => Array.from({ length: count }, (_, i) => `${i + 1} on its line`)

/** Where a code box's code is: its first character, and the right end of its longest line. */
const codePlace = (box: Locator) =>
	box.evaluate((box) => {
		const { view, state } = (box as TiptapEditorHTMLElement).editor!
		let end = 1
		const ends = state.doc.textContent.split('\n').map((line) => {
			end += line.length
			const { right } = view.coordsAtPos(end, -1)
			end += 1
			return right
		})
		const { left, top, bottom } = view.coordsAtPos(1, 1)
		const last = view.coordsAtPos(state.doc.content.size - 1, -1)
		return { left, top, bottom, linesEnd: last.bottom, longestEnd: Math.max(...ends) }
	})

/** A long line goes on past the box's right edge, to scroll to. */
const scrolls = async (box: Locator) => {
	const { x, width } = (await box.boundingBox())!
	return (await codePlace(box)).longestEnd > x + width
}

/** Scrolls a code box sideways as a person does, by a wheel over its first line. */
const wheel = async (page: Page, box: Locator, by: number) => {
	const { x, width } = (await box.boundingBox())!
	const { top, bottom } = await codePlace(box)
	await page.mouse.move(x + width / 2, (top + bottom) / 2)
	await page.mouse.wheel(by, 0)
}

/** Scrolls a code box sideways by a wheel, and waits till it's there. */
const wheelAlong = async (page: Page, box: Locator, by: number) => {
	const { left } = await codePlace(box)
	await wheel(page, box, by)
	await expect
		.poll(async () => Math.round((await codePlace(box)).left))
		.toBe(Math.round(left - by))
	await settle(page)
}

/** Wheels a code box back to its start, where its code sits at rest (a box may open scrolled to
 * the cursor), and says where its code is then. By as far as it's scrolled, as a person wheels: a
 * wheel on past the start is Chrome's to take the page back (Linux). */
const wheelToStart = async (page: Page, box: Locator) => {
	const along = await box.evaluate((box) => {
		for (let at = box.querySelector('code'); at && at !== box; at = at.parentElement)
			if (at.scrollLeft > 0) return at.scrollLeft
		return 0
	})
	if (along === 0) return codePlace(box)
	await wheel(page, box, -along)
	let last = Number.NaN
	await expect
		.poll(async () => {
			const { left } = await codePlace(box)
			const isStill = left === last
			last = left
			return isStill
		})
		.toBe(true)
	// Chrome sends wheels that come within half a second of a first to what that one scrolled, which,
	// for a box already at its start, is the page.
	await page.waitForTimeout(600)
	return codePlace(box)
}

/** The box as drawn from its left edge to the end of its numbers, down to its last line. */
const numberColumn = async (page: Page, box: Locator) => {
	const { x, y } = (await box.boundingBox())!
	const { linesEnd } = await codePlace(box)
	const numbersEnd = await box.evaluate((box) =>
		Math.max(
			...[...box.querySelectorAll('[data-line]')].map(
				(number) => number.getBoundingClientRect().right,
			),
		),
	)
	return page.screenshot({
		clip: { x, y, width: numbersEnd - x, height: linesEnd - y },
		caret: 'hide',
	})
}

const turnWrapOn = async (page: Page) => {
	await panel(page).getByRole('button', { name: 'Code options' }).click()
	await page.getByRole('button', { name: 'Wrap long lines' }).click()
}

test('each line has its number, as it is typed, and typing goes where it should', async ({
	page,
}) => {
	await openStyle(page)
	await style(page).click()
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type('color: red;')
	await page.keyboard.press('Enter')
	await page.keyboard.press('Enter')
	await page.keyboard.type('margin: 0;')
	expect(await numbers(style(page))).toEqual(allRight(3))
	// On to the empty line between, and to a line's start, where a number is.
	await page.keyboard.press('ArrowUp')
	await page.keyboard.type('padding: 0;')
	await expect(style(page)).toHaveText('color: red;\npadding: 0;\nmargin: 0;')
	const { length } = 'padding: 0;'
	for (let i = 0; i < length; i++) await page.keyboard.press('ArrowLeft')
	await page.keyboard.type('/**/')
	await expect(style(page)).toHaveText('color: red;\n/**/padding: 0;\nmargin: 0;')
	for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
	await page.keyboard.type(' ')
	await expect(style(page), 'left over a number is one step').toHaveText(
		'color: red; \n/**/padding: 0;\nmargin: 0;',
	)
	await page.keyboard.press('ArrowRight')
	await page.keyboard.press('Backspace')
	await expect(style(page), 'Backspace at a line’s start joins it on').toHaveText(
		'color: red; /**/padding: 0;\nmargin: 0;',
	)
	expect(await numbers(style(page))).toEqual(allRight(2))
})

test('typing over all the code keeps what is typed, however it was selected', async ({ page }) => {
	await openStyle(page)
	await style(page).click()
	await page.keyboard.type('color: red;')
	await page.keyboard.press('Shift+Home')
	await page.keyboard.type('m')
	await expect(style(page), 'over a line selected with Shift').toHaveText('m')
	await page.keyboard.press('ControlOrMeta+a')
	// Text that comes with no key, as an emoji picked or dictation gives it.
	await page.keyboard.insertText('margin: 0;')
	await expect(style(page), 'over everything, with no key').toHaveText('margin: 0;')
})

test('the cursor goes through numbered lines one step at a time', async ({ page }) => {
	await openCodeView(page, '<p>One</p>')
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type('ab')
	for (const key of ['Enter', 'Enter', 'c', 'd', 'Enter']) await page.keyboard.press(key)
	const at = () =>
		codeView(page).evaluate(
			(box) => (box as TiptapEditorHTMLElement).editor!.state.selection.head,
		)
	const walk = async (key: string) => {
		const seen: number[] = []
		for (let i = 0; i < 7; i++) {
			await page.keyboard.press(key)
			await settle(page)
			seen.push(await at())
		}
		return seen
	}
	expect(await at()).toBe(8)
	expect(await walk('ArrowLeft')).toEqual([7, 6, 5, 4, 3, 2, 1])
	expect(await walk('ArrowRight')).toEqual([2, 3, 4, 5, 6, 7, 8])
	expect(await numbers(codeView(page))).toEqual(allRight(4))
})

test('a press on a line’s number puts the cursor at the line’s start', async ({ page }) => {
	await openCodeView(page, '<p>One</p>')
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type('one')
	for (const key of ['Enter', 't', 'w', 'o', 'Enter', 'x']) await page.keyboard.press(key)
	const box = codeView(page)
	const { x } = (await box.locator('pre').boundingBox())!
	const line2 = await box.evaluate((box) => {
		const { view } = (box as TiptapEditorHTMLElement).editor!
		const { left, top, bottom } = view.coordsAtPos(5, 1)
		return { left, middle: (top + bottom) / 2 }
	})
	// A third of the way from the box's edge to where the code starts: on the number.
	await page.mouse.click(x + (line2.left - x) / 3, line2.middle)
	await expect(box).toBeFocused()
	expect(
		await box.evaluate((box) => (box as TiptapEditorHTMLElement).editor!.state.selection.head),
	).toBe(5)
})

test('a number is never copied with the code, nor read out', async ({ page }) => {
	await openCodeView(page, '<p>One</p><p>Two</p>')
	await page.keyboard.press('ControlOrMeta+a')
	const copied = await codeView(page).evaluate((box) => {
		const data = new DataTransfer()
		box.dispatchEvent(
			new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true }),
		)
		return data.getData('text/plain')
	})
	expect(copied.trim()).toBe('<p>One</p>\n<p>Two</p>')
	expect(await codeView(page).ariaSnapshot()).not.toMatch(/\d/)
})

test('long lines wrap in every box once chosen, and still do after a reload', async ({
	page,
	themeClass,
}) => {
	const long = `color: red; font-family: ${'a-font, '.repeat(12)}serif`
	await openStyle(page, long)
	expect(await scrolls(style(page))).toBe(true)
	await finishFades(page)
	await wheelToStart(page, style(page))
	await wheelAlong(page, style(page), 100)
	const scrolled = await numberColumn(page, style(page))
	await wheelAlong(page, style(page), 105)
	expect(
		(await numberColumn(page, style(page))).equals(scrolled),
		'the number stays while its line scrolls under it',
	).toBe(true)

	await turnWrapOn(page)
	await expect.poll(() => scrolls(style(page))).toBe(false)
	expect(await numbers(style(page))).toEqual(allRight(1))

	await page.reload()
	await openTests(page, themeClass)
	await openCodeView(page, `<p>${'A long paragraph. '.repeat(30)}</p><p>After</p>`)
	expect(await scrolls(codeView(page))).toBe(false)
	const shown = await numbers(codeView(page))
	expect(shown).toEqual(allRight(shown.length))
	await page.getByRole('button', { name: 'Editor actions' }).click()
	const wrap = page.getByRole('button', { name: 'Wrap long lines' })
	await expect(wrap).toHaveAttribute('aria-pressed', 'true')
	await wrap.click()
	await expect.poll(() => scrolls(codeView(page))).toBe(true)
})

test('the code shows its scrollbars once chosen, in every box, and still does after a reload', async ({
	page,
	themeClass,
}) => {
	const scrollbars = async () =>
		(await sidewaysScrollIn(codeView(page)))?.scrollbars ?? 'nothing scrolls'
	await openCodeView(page, `<p>${'A long paragraph. '.repeat(30)}</p>`)
	expect(await scrollbars(), 'by default its scrollbars are hidden').toBe('none')
	await page.getByRole('button', { name: 'Editor actions' }).click()
	const show = page.getByRole('button', { name: 'Show scrollbars' })
	await expect(show).toHaveAttribute('aria-pressed', 'false')
	await show.click()
	await expect.poll(scrollbars).toBe('auto')

	await page.reload()
	await openTests(page, themeClass)
	await openCodeView(page, `<p>${'A long paragraph. '.repeat(30)}</p>`)
	expect(await scrollbars()).toBe('auto')
	await page.getByRole('button', { name: 'Editor actions' }).click()
	await expect(show).toHaveAttribute('aria-pressed', 'true')
	await show.click()
	await expect.poll(scrollbars).toBe('none')
})

test('in the code view, a line scrolled along goes under its number, and the cursor stays clear of it', async ({
	page,
}) => {
	await openCodeView(page, `<p>${'A long paragraph. '.repeat(30)}</p>`)
	await finishFades(page)
	const box = codeView(page)
	const { left: codeStart, top, bottom } = await wheelToStart(page, box)
	await wheelAlong(page, box, 100)
	const scrolled = await numberColumn(page, box)
	await wheelAlong(page, box, 105)
	expect((await numberColumn(page, box)).equals(scrolled)).toBe(true)

	// Pressed in the gap beside the numbers, over code scrolled under it: still before the code, so
	// the cursor goes to the line's start.
	await wheelToStart(page, box)
	await page.mouse.click(codeStart + 300, (top + bottom) / 2)
	await wheelAlong(page, box, 100)
	await page.mouse.click(codeStart - 2, (top + bottom) / 2)
	expect(
		await box.evaluate((box) => (box as TiptapEditorHTMLElement).editor!.state.selection.head),
	).toBe(1)

	await wheelToStart(page, box)
	await page.mouse.click(codeStart + 300, (top + bottom) / 2)
	for (let i = 0; i < 90; i++) await page.keyboard.press('ArrowRight')
	for (let i = 0; i < 90; i++) {
		await page.keyboard.press('ArrowLeft')
		await settle(page)
		// What's drawn where the cursor is: the code, not the numbers in front of it.
		const isCovered = await page.evaluate(() => {
			const { left, top, bottom } = getSelection()!.getRangeAt(0).getBoundingClientRect()
			const there = document.elementFromPoint(left + 1, (top + bottom) / 2)
			return there?.closest('[aria-hidden="true"]') != null
		})
		expect(isCovered, 'the cursor covered by the numbers').toBe(false)
	}
})

/** Formats the code view's code, and waits until that's done: the menu's item answers a press at once. */
async function formatCode(page: Page) {
	await codeView(page).evaluate((box) => {
		const { view } = (box as TiptapEditorHTMLElement).editor!
		const { state } = view
		Object.assign(window, { hasFormatted: () => view.state !== state && view.hasFocus() })
	})
	await page.getByRole('button', { name: 'Editor actions' }).click()
	await page.getByRole('button', { name: 'Format code' }).click()
	await expect
		.poll(() =>
			page.evaluate(() =>
				(window as unknown as { hasFormatted: () => boolean }).hasFormatted(),
			),
		)
		.toBe(true)
}

test('the code view formats its code, with the cursor where it was in it, and Undo takes it back', async ({
	page,
}) => {
	await openCodeView(page, '<p>One</p>')
	await page.keyboard.press('ControlOrMeta+a')
	const messy = '<div   data-container><p>One</p><p>Two</p></div>'
	await page.keyboard.type(messy)
	const { length: fromTheEnd } = 'wo</p></div>'
	for (let i = 0; i < fromTheEnd; i++) await page.keyboard.press('ArrowLeft')
	await formatCode(page)
	await expect(codeView(page)).toHaveText(
		'<div data-container>\n\t<p>One</p>\n\t<p>Two</p>\n</div>\n',
		{ useInnerText: false },
	)
	await expect(codeView(page)).toBeFocused()
	await page.keyboard.press('ControlOrMeta+z')
	await expect(codeView(page), 'Undo').toHaveText(messy)

	await formatCode(page)
	await page.keyboard.type('!')
	await expect(codeView(page), 'typed where the cursor was').toContainText('<p>T!wo</p>')

	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type('<div>One</span></div>')
	await page.getByRole('button', { name: 'Editor actions' }).click()
	await page.getByRole('button', { name: 'Format code' }).click()
	await expect(
		page.getByText('Formatting error on line 1: Unexpected closing tag "span"'),
	).toBeVisible()
	await expect(codeView(page), 'left as it was').toHaveText('<div>One</span></div>')
})

test('formatted with everything selected, or with no code, the cursor is in the code after', async ({
	page,
}) => {
	await openCodeView(page, '<p>One</p>')
	await page.keyboard.press('ControlOrMeta+a')
	await formatCode(page)
	await page.keyboard.type('<p>Two</p>')
	await expect(codeView(page)).toHaveText(/^<p>One<\/p>\s*<p>Two<\/p>\s*$/)

	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.press('Backspace')
	await formatCode(page)
	await page.keyboard.press('Enter')
	await page.keyboard.type('Three')
	expect(await codeView(page).evaluate((box) => box.textContent)).toBe('\nThree')
})

test('formatting long code leaves the cursor’s line at the same height', async ({ page }) => {
	await openCodeView(page, '<p>One</p>')
	await page.keyboard.press('ControlOrMeta+a')
	await codeView(page).evaluate((box) =>
		(box as TiptapEditorHTMLElement).editor!.commands.insertContent({
			type: 'text',
			text: Array.from({ length: 100 }, (_, i) => `<div><p>${i}</p><p>Words</p></div>`).join(
				'',
			),
		}),
	)
	await codeView(page).evaluate((box) => {
		const { commands, state } = (box as TiptapEditorHTMLElement).editor!
		commands.setTextSelection(state.doc.textContent.indexOf('<p>50<') + 4)
	})
	const cursorTop = () =>
		page.evaluate(() => getSelection()!.getRangeAt(0).getBoundingClientRect().top)
	const before = await cursorTop()
	await formatCode(page)
	await expect(codeView(page)).toContainText('\n\t<p>50</p>\n', { useInnerText: false })
	await expect.poll(async () => Math.abs((await cursorTop()) - before)).toBeLessThan(3)
	await expect(codeView(page)).toBeFocused()
})

test('on a small screen the code view reaches the screen’s edges', async ({ page }) => {
	await setPage(page, '<p id="words">Words</p>')
	const words = (await page.locator('#words').boundingBox())!
	const open = async () => {
		await page.getByRole('button', { name: 'Code view' }).click()
		return (await codeView(page).locator('pre').boundingBox())!
	}
	const wide = await open()
	expect(wide.x, 'with a margin on a wide one').toBeGreaterThanOrEqual(words.x)

	const width = 390
	await page.setViewportSize({ width, height: 800 })
	const box = () => codeView(page).locator('pre').boundingBox()
	await expect.poll(async () => (await box())!.width, 'the screen’s width').toBe(width)
	expect((await box())!.x).toBe(0)
	const code = (await codeView(page).locator('code').boundingBox())!
	expect(code.x, 'some room round it still').toBeGreaterThan(8)
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
})

test('a long value typed in the panel without a pause is all kept', async ({ page }) => {
	await openStyle(page)
	const id = panel(page).getByRole('textbox', { name: 'id', exact: true })
	const long = 'a-long-id-'.repeat(8)
	await id.fill('')
	await id.pressSequentially(long)
	await expect(id).toHaveValue(long)
	await id.press('Enter')
	await expect(id).toHaveValue(long)
})

test('full screen and back keep the code, its cursor and its Undo, and the panel open', async ({
	page,
}) => {
	await openStyle(page)
	await style(page).click()
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type('color: green')
	for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
	await panel(page).getByRole('button', { name: 'Full screen', exact: true }).click()
	const dialog = page.getByRole('dialog', { name: 'Style' })
	await expect(dialog).toBeVisible()
	await expect(style(page)).toBeFocused()
	// The cursor is put back a frame after the keys: sooner than anyone types.
	await settle(page)
	await page.keyboard.type('dark')
	await expect(style(page)).toHaveText('color: darkgreen')
	await expect(page.locator('#styled')).toHaveCSS('color', 'rgb(0, 100, 0)')

	await dialog.getByRole('button', { name: 'Exit full screen' }).click()
	await expect(dialog).toBeHidden()
	await expect(page.getByRole('tooltip'), 'its button moved from under the pointer').toHaveCount(
		0,
	)
	await expect(panel(page)).toBeVisible()
	await expect(style(page)).toBeFocused()
	await settle(page)
	await page.keyboard.type('X')
	await expect(style(page), 'the cursor where it was').toHaveText('color: darkXgreen')
	await page.keyboard.press('ControlOrMeta+z')
	await expect(style(page)).not.toContainText('X')
})

test('one Esc closes one thing: the menu, then full screen, then the panel', async ({ page }) => {
	await openStyle(page)
	const dialog = page.getByRole('dialog', { name: 'Style' })
	const wrap = page.getByRole('button', { name: 'Wrap long lines' })
	const fullScreen = panel(page).getByRole('button', { name: 'Full screen', exact: true })
	await fullScreen.click()
	const menu = dialog.getByRole('button', { name: 'Code options' })
	await menu.click()
	await expect(wrap).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(wrap).toBeHidden()
	await expect(dialog).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(dialog).toBeHidden()
	await expect(panel(page)).toBeVisible()

	// With the focus on nothing: pressed between the buttons.
	await fullScreen.click()
	await expect(style(page)).toBeFocused()
	await settle(page)
	const { x, y, width, height } = (await menu.boundingBox())!
	await page.mouse.click(x + width / 2, y + height + 100)
	await expect(style(page)).not.toBeFocused()
	await page.keyboard.press('Escape')
	await expect(dialog).toBeHidden()
	await expect(panel(page)).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(panel(page)).toBeHidden()
})

test('Tab goes from the code to its buttons', async ({ page, browserName }) => {
	const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
	await openStyle(page)
	await style(page).click()
	await page.keyboard.press(tab)
	await expect(panel(page).getByRole('button', { name: 'Code options' })).toBeFocused()
	await page.keyboard.press(tab)
	const fullScreen = panel(page).getByRole('button', { name: 'Full screen', exact: true })
	await expect(fullScreen).toBeFocused()
	await page.keyboard.press('Enter')
	await expect(page.getByRole('dialog', { name: 'Style' })).toBeVisible()
})

test('the buttons never cover the code, and stay in their corners', async ({ page }) => {
	await openStyle(page, `color: red; font-family: ${'a-font, '.repeat(40)}serif`)
	const inCorners = async () => {
		await settle(page)
		const code = (await style(page).boundingBox())!
		const menu = (await page.getByRole('button', { name: 'Code options' }).boundingBox())!
		const screen = (await page.getByRole('button', { name: /full screen/i }).boundingBox())!
		expect(menu.x).toBeGreaterThanOrEqual(code.x + code.width - 0.5)
		expect(screen.x).toBeGreaterThanOrEqual(code.x + code.width - 0.5)
		expect(menu.y + menu.height).toBeLessThanOrEqual(screen.y + 0.5)
		expect(Math.abs(menu.y - code.y)).toBeLessThan(20)
		expect(Math.abs(screen.y + screen.height - code.y - code.height)).toBeLessThan(20)
	}
	await inCorners()
	await turnWrapOn(page)
	await inCorners()
	await page.getByRole('button', { name: 'Full screen', exact: true }).click()
	await inCorners()
})
