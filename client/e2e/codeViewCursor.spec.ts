import type { Page, Request } from '@playwright/test'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import { openTests, selectBlock, settle } from './helpers'

// The cursor across the code view (codeViewCursor.ts), on the test page's "Warnings" cases and a
// table: each way it goes to the same place, or the nearest the other view has, its line at the
// same height on the screen.

test.beforeEach(async ({ page, themeClass }) => {
	await openTests(page, themeClass)
})

const codeViewButton = (page: Page) => page.getByRole('button', { name: 'Code view' })
// The editor on screen: in the code view, the page's is hidden.
const shownEditor = (page: Page) => page.locator('.tiptap.page-document:visible')
// Opening, the code view loads what reads the code on the way back (parse5, the first time): the
// way back waits for none of it, and a person takes longer than its loading to come back.
const switchView = async (page: Page, toCode: boolean) => {
	const loading: Promise<unknown>[] = []
	const onRequest = (request: Request) => {
		if (request.resourceType() === 'script')
			loading.push(request.response().then((response) => response?.finished()))
	}
	page.on('request', onRequest)
	await codeViewButton(page).click()
	await expect(codeViewButton(page)).toHaveAttribute('aria-pressed', String(toCode))
	await expect(shownEditor(page)).toBeFocused()
	await expect(page.locator('.tiptap.page-document')).toHaveCount(toCode ? 2 : 1)
	page.off('request', onRequest)
	await Promise.all(loading)
	// Run, once arrived.
	await settle(page)
}

/** What's selected in the view on screen, or the text either side of its cursor, and its line's height. */
const cursor = (page: Page) =>
	page.evaluate(() => {
		const editor = [
			...document.querySelectorAll<TiptapEditorHTMLElement>('.tiptap.page-document'),
		].find((el) => el.checkVisibility())!.editor!
		const { selection, doc } = editor.state
		const top = Math.round(editor.view.coordsAtPos(selection.from).top)
		if ('node' in selection) {
			const { attrs } = selection.node as { attrs: { id?: string } }
			return { block: attrs.id, top }
		}
		const { $from } = selection
		const text = $from.parent.textContent
		return {
			before: text.slice(0, $from.parentOffset),
			after: text.slice($from.parentOffset),
			selected: doc.textBetween(selection.from, selection.to),
			top,
		}
	})

/**
 * The page's cursor `from` characters into the text of the block with this id, or `from` to `to`
 * selected. Put in, not clicked: in WebKit a click's cursor sometimes lands after the next key.
 */
const putOnPage = (page: Page, id: string, from: number, to = from) =>
	page.evaluate(
		({ id, from, to }) => {
			const editor =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
			let start = -1
			editor.state.doc.descendants((node, pos) => {
				if (node.attrs['id'] === id) start = pos + 1
			})
			editor
				.chain()
				.setTextSelection({ from: start + from, to: start + to })
				.focus()
				.run()
		},
		{ id, from, to },
	)

/**
 * The code view's cursor put just before, or in, the first `find` in its code (`plus` later), or
 * `length` of it selected from there.
 */
const putInCode = (page: Page, find: string, plus = 0, length = 0) =>
	page.evaluate(
		({ find, plus, length }) => {
			const code = [
				...document.querySelectorAll<TiptapEditorHTMLElement>('.tiptap.page-document'),
			].find((el) => el.checkVisibility())!.editor!
			const at = code.getText().indexOf(find)
			if (at < 0) throw new Error(`putInCode: no ${find}`)
			// Its code starts after the code block's opening, at 1.
			code.commands.setTextSelection({ from: at + plus + 1, to: at + plus + length + 1 })
		},
		{ find, plus, length },
	)

test('a cursor in text is at the same place in the code and back, its line where it was', async ({
	page,
}) => {
	await putOnPage(page, 'warned-stack-text', 3)
	// Its line well inside the screen, 400px down.
	await page.evaluate(() => {
		const editor =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
		scrollBy({ top: editor.view.coordsAtPos(editor.state.selection.from).top - 400 })
	})
	await settle(page)
	const before = await cursor(page)
	expect(before).toMatchObject({ before: 'Two', after: ' arrangements' })

	await switchView(page, true)
	const inCode = await cursor(page)
	expect(inCode.before).toMatch(/<p id="warned-stack-text">Two$/)
	expect(inCode.after).toMatch(/^ arrangements<\/p>/)
	// To within 1px: browsers scroll by whole pixels, and a line sits at a different fraction of
	// one in each view.
	expect(
		Math.abs(inCode.top - before.top),
		'its line where it was on the screen',
	).toBeLessThanOrEqual(1)

	// Moved in the code: the page's cursor goes there.
	for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
	await settle(page)
	const moved = await cursor(page)
	await switchView(page, false)
	const back = await cursor(page)
	expect(back).toMatchObject({ before: 'Two arr', after: 'angements' })
	expect(Math.abs(back.top - moved.top), 'its line where it was in the code').toBeLessThanOrEqual(
		1,
	)
})

test('selected text is selected in the code, and back', async ({ page }) => {
	await putOnPage(page, 'warned-stack-text', 4, 7)
	await settle(page)
	expect(await cursor(page)).toMatchObject({ selected: 'arr' })
	await switchView(page, true)
	expect(await cursor(page)).toMatchObject({ selected: 'arr' })
	await switchView(page, false)
	expect(await cursor(page)).toMatchObject({ before: 'Two ', selected: 'arr' })
})

test('a selected block is its whole code selected, and comes back selected', async ({ page }) => {
	const toolbar = page.locator('.floating-toolbar')
	for (const [id, code] of [
		[
			'center-picture',
			'<img class="sl-center" id="center-picture" src="/placeholders/bauhaus-400x300.svg" />',
		],
		[
			'warned-stack',
			'<layout-stack class="sl-inset" id="warned-stack"><p id="warned-stack-text">Two arrangements</p></layout-stack>',
		],
	] as const) {
		await selectBlock(page, id)
		await switchView(page, true)
		expect(await cursor(page), id).toMatchObject({ selected: code })
		await switchView(page, false)
		expect(await cursor(page), id).toMatchObject({ block: id })
		await expect(toolbar, `${id}'s toolbar`).toBeVisible()
	}
})

test("a block's whole code selected comes back as the block, with its toolbar", async ({
	page,
}) => {
	// Inside the Stack, deeper than the toolbar goes until a block there is selected.
	const paragraph = '<p id="warned-stack-text">Two arrangements</p>'
	await page.locator('#warned-line').click()
	await switchView(page, true)
	await putInCode(page, paragraph, 0, paragraph.length)
	await switchView(page, false)
	expect(await cursor(page)).toMatchObject({ block: 'warned-stack-text' })
	// The toolbar on the paragraph, not the Stack around it, which has a warning.
	await expect(
		page.locator('.floating-toolbar').getByRole('button', { name: /^Attributes/ }),
	).toHaveAccessibleName('Attributes')
})

test('a cursor between tags or in one goes to the nearest place on the page', async ({ page }) => {
	await page.locator('#warned-stack-text').click()
	const stackLine =
		'<layout-stack class="sl-inset" id="warned-stack"><p id="warned-stack-text">Two arrangements</p></layout-stack>'
	const backFrom = async (find: string, plus: number) => {
		await switchView(page, true)
		await putInCode(page, find, plus)
		await switchView(page, false)
		return cursor(page)
	}
	// In a block's setting: that block, at the start of its text.
	expect(await backFrom('sl-inset" id="warned-stack"', 3), 'in a setting').toMatchObject({
		before: '',
		after: 'Two arrangements',
	})
	// In a closing tag, or after it on its line: the end of the block it closes.
	expect(await backFrom('arrangements</p></layout-stack>', 20), 'in a closing tag').toMatchObject(
		{
			before: 'Two arrangements',
			after: '',
		},
	)
	expect(await backFrom(stackLine, stackLine.length), 'at the end of the line').toMatchObject({
		before: 'Two arrangements',
		after: '',
	})
	// In an inline piece's tag: just before the piece, in the line's text.
	expect(await backFrom('<span style="width: 10cqw', 8), "in a piece's tag").toMatchObject({
		before: 'A line with ',
		after: 'a piece in it',
	})
	// In a picture's tag: the picture.
	expect(await backFrom('<img class="sl-center"', 6), "in a picture's tag").toMatchObject({
		block: 'center-picture',
	})
	// Between a table's cells, where the browser moves any text out of the table: at the start of
	// a line, the next cell; at the end of one, the cell on it.
	expect(
		await backFrom('<td>\n        <layout-stack class="sf-gap-sm" id="t1-stack"', -6),
		'between cells',
	).toMatchObject({
		before: '',
		after: 'In a cell',
	})
	expect(
		await backFrom(
			'</td>\n      <td>\n        <layout-stack class="sf-gap-sm" id="t1-stack"',
			5,
		),
		'after a cell on its line',
	).toMatchObject({ before: 'Short', after: '' })
	// At the start of a closing tag's line: the end of the block it closes, here the cell's last text.
	expect(
		await backFrom(
			'>\n      </td>\n      <td>\n        <layout-columns class="sf-gap-md sl-collapse-sm" id="t2-columns"',
			2,
		),
		"at the start of a closing tag's line",
	).toMatchObject({ before: 'c', after: '' })
})

test('a run of text selected exactly in the code comes back as text selected', async ({ page }) => {
	await page.locator('#warned-line').click()
	await switchView(page, true)
	await putInCode(page, 'Two arrangements</p>', 0, 'Two arrangements'.length)
	await switchView(page, false)
	expect(await cursor(page)).toMatchObject({ selected: 'Two arrangements' })
})

test('select all in the code view selects the whole page', async ({ page }) => {
	await page.locator('#warned-line').click()
	await switchView(page, true)
	await page.keyboard.press('ControlOrMeta+a')
	await switchView(page, false)
	const { selected, whole } = await page.evaluate(() => {
		const { doc, selection } =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!.state
		return {
			selected: doc.textBetween(selection.from, selection.to),
			whole: doc.textBetween(0, doc.content.size),
		}
	})
	expect(selected).toBe(whole)
})

for (const [where, id] of [
	['a line', 'warned-line'],
	["a component block's text", 'warned-stack-text'],
] as const)
	test(`bold turned on at the cursor is kept through a look at the code, in ${where}`, async ({
		page,
	}) => {
		await putOnPage(page, id, 3)
		await settle(page)
		await page.keyboard.press('ControlOrMeta+b')
		await switchView(page, true)
		await switchView(page, false)
		await page.keyboard.type('q')
		await expect(page.locator(`#${id} strong`)).toHaveText('q')
	})

test("an icon font's character in the page stays, and the cursor goes where it was", async ({
	page,
}) => {
	// Material Icons' "error": U+E000, from Unicode's private use, as the cursor's markers are.
	const icon = String.fromCodePoint(0xe000)
	await putOnPage(page, 'warned-line', 0)
	await page.keyboard.type(icon)
	await putOnPage(page, 'warned-stack-text', 3)
	await switchView(page, true)
	const inCode = await cursor(page)
	expect(inCode.selected).toBe('')
	expect(inCode.before).toMatch(/>Two$/)
	await page.keyboard.type('x')
	await switchView(page, false)
	await expect(page.locator('#warned-line')).toHaveText(`${icon}A line with a piece in it`)
	await expect(page.locator('#warned-stack-text')).toHaveText('Twox arrangements')
	expect(await cursor(page)).toMatchObject({ before: 'Twox' })
})

test("the end of a code block's last line comes back there", async ({ page }) => {
	// A code block ending in a line break, as pasted code often does.
	await page.evaluate(() => {
		const editor =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
		editor.commands.insertContentAt(editor.state.doc.content.size, {
			type: 'codeBlock',
			content: [{ type: 'text', text: 'one\ntwo\n' }],
		})
	})
	await page.locator('#warned-line').click()
	await switchView(page, true)
	await putInCode(page, 'one\ntwo\n</code>', 'one\ntwo'.length)
	await switchView(page, false)
	expect(await cursor(page)).toMatchObject({ before: 'one\ntwo', after: '\n' })
})

test('a cursor in a tag is placed in code only the page reads, as the page reads it', async ({
	page,
}) => {
	await page.locator('#warned-stack-text').click()
	await switchView(page, true)
	// A stray closing tag, which the browser leaves out and Prettier's reader refuses.
	await putInCode(page, '</layout-stack>', '</layout-stack>'.length)
	await page.keyboard.type('</b>')
	await putInCode(page, 'sl-inset" id="warned-stack"', 3)
	await switchView(page, false)
	expect(await cursor(page)).toMatchObject({ before: '', after: 'Two arrangements' })
})

test("what the page can't keep is marked where it is in its code, with why", async ({ page }) => {
	await switchView(page, true)
	const marked = shownEditor(page).locator('.code-problem')
	await settle(page)
	await expect(marked, 'nothing in the page as it is written').toHaveCount(0)
	const codeEditor = (change: 'in' | 'out') =>
		page.evaluate((change) => {
			const { editor } = [
				...document.querySelectorAll<TiptapEditorHTMLElement>('.tiptap.page-document'),
			].find((el) => el.checkVisibility())!
			const added =
				'<!-- a note --><p>A & <b>B</b> <font>C</font> <code class="mine">D</code></p>\n'
			const { tr } = editor!.state
			editor!.view.dispatch(
				change === 'in' ? tr.insertText(added, 1) : tr.delete(1, 1 + added.length),
			)
		}, change)
	await codeEditor('in')
	await expect(marked.filter({ hasText: 'note' }).first()).toHaveAttribute(
		'title',
		"The page can't keep comments: <!-- a note -->.",
	)
	const words = (message: string) =>
		shownEditor(page).locator(`.code-problem[title="${message}"]`).allTextContents()
	expect((await words("The page can't keep <font> inside <p>.")).join('')).toBe('<font>')
	expect((await words("The page can't keep the class mine on <code>.")).join('')).toBe(
		'class="mine"',
	)
	await codeEditor('out')
	await expect(marked).toHaveCount(0)
})

test("a setting's value the page can't take is marked, with what it takes", async ({ page }) => {
	await switchView(page, true)
	await page.evaluate(() => {
		const { editor } = [
			...document.querySelectorAll<TiptapEditorHTMLElement>('.tiptap.page-document'),
		].find((el) => el.checkVisibility())!
		const at = editor!.state.doc.textContent.indexOf('columns="3"') + 'columns="'.length + 1
		editor!.view.dispatch(editor!.state.tr.insertText('9', at, at + 1))
	})
	const marked = shownEditor(page).locator('.code-problem')
	await expect(marked.filter({ hasText: 'columns' }).first()).toHaveAttribute(
		'title',
		/^The page can't read this code: Expected one of 2, 3, 4/,
	)
})

test("code the page can't read keeps the code view and its cursor", async ({ page }) => {
	await page.locator('#warned-stack-text').click()
	await switchView(page, true)
	await page.keyboard.type('<nope>')
	const typed = await cursor(page)
	await codeViewButton(page).click()
	await settle(page)
	await expect(codeViewButton(page)).toHaveAttribute('aria-pressed', 'true')
	expect(await cursor(page)).toEqual(typed)
})
