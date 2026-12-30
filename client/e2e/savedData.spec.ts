import type { Page } from '@playwright/test'
import { SITE_DATA_ID } from '@sitefreq/shared/pageDocument'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import {
	copiedText,
	fakeReplies,
	setClipboard,
	settle,
	steadyRequests,
	storedPage,
	useTheme,
	type Json,
} from './helpers'

// The site's saved data in a page (T-316): `{{company.phone}}`, one piece showing its value in the editor,
// and its value on the page. No check can sign in, so the admin's session and the calls are faked.

const text = (text: string, ...marks: Json[]) => ({ type: 'text', text, marks })
const link = (href: string) => ({ type: 'link', attrs: { href } })
const paragraph = (...content: Json[]) => ({ type: 'paragraph', content })
const PAGE = [
	paragraph(
		text('Ring '),
		text('{{company.phone}}', link('tel:{{company.phone}}')),
		text(' now'),
	),
	paragraph(text('{{company.phone}}', { type: 'code' })),
	paragraph(text('{{company.fone}}')),
	paragraph(text('Write', link('mailto:{{company.mail}}'))),
	paragraph(text('Last')),
	paragraph(text('Fax {{company.fax}}')),
]

/** A site with data, whose page, stored or published, holds these blocks. */
async function site(page: Page, content: Json[]) {
	const data: Record<string, Json> = {
		siteTitle: 'A site',
		mainMenu: [],
		company: { phone: '01234 567', staff: 4, fax: '' },
	}
	const saves: string[] = []
	const stored = { pageId: 5, version: 1, frameId: null, isFrame: false, imageUrl: null }
	await steadyRequests(page)
	// As the server writes it in every page.
	await page.route('**/*', async (route) => {
		if (route.request().resourceType() !== 'document') return route.fallback()
		const answer = await route.fetch()
		const body = (await answer.text()).replace(
			new RegExp(`(<script[^>]*id="${SITE_DATA_ID}"[^>]*>).*?(</script>)`, 's'),
			(_all, start: string, end: string) => start + JSON.stringify(data) + end,
		)
		return route.fulfill({ response: answer, body })
	})
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'publicSiteData.get': () => JSON.stringify(data),
		'Pages.getBySlug': {
			...storedPage('saved-data', 'Saved data', content),
			...stored,
			frame: null,
		},
		'adminPages.save': (_, input) => {
			const { contentJson, newVersion } = input as { contentJson: string; newVersion: number }
			saves.push(contentJson)
			return { version: newVersion }
		},
	})
	return { data, saves }
}
const editorBox = (page: Page) => page.locator('.tiptap.page-document:visible')
async function openEditor(page: Page, themeClass: string | null, content: Json[]) {
	const made = await site(page, content)
	await page.goto('/editor/saved-data')
	await editorBox(page).waitFor()
	await useTheme(page, themeClass)
	await settle(page)
	return made
}
const pageJson = (page: Page) =>
	page.evaluate(() =>
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.state.doc.toString(),
	)
/** The page's cursor at the start or end of a line, once the editor has the keys, which it takes a frame
 * after it's asked. */
async function putCursor(page: Page, line: number, at: 'start' | 'end') {
	await page.evaluate(
		([line, at]) => {
			const { editor } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			let pos = 0
			for (let i = 0; i < line; i++) pos += editor!.state.doc.child(i).nodeSize
			const inside = at === 'start' ? 0 : editor!.state.doc.child(line).content.size
			editor!
				.chain()
				.focus()
				.setTextSelection(pos + 1 + inside)
				.run()
		},
		[line, at] as const,
	)
	await expect(editorBox(page)).toBeFocused()
}

test('a visitor sees the values, code as it is written, and nothing for a missing one', async ({
	page,
	themeClass,
}) => {
	await site(page, PAGE)
	await page.goto('/saved-data')
	const lines = page.locator('main .page-document > p')
	await expect(lines).toHaveCount(6)
	await useTheme(page, themeClass)
	await expect(lines.nth(0)).toHaveText('Ring 01234 567 now')
	await expect(lines.nth(0).getByRole('link')).toHaveAttribute('href', 'tel:01234 567')
	await expect(lines.nth(1)).toHaveText('{{company.phone}}')
	await expect(lines.nth(2)).toHaveText('')
	await expect(lines.nth(3)).toHaveText('Write')
	await expect(lines.nth(3).locator('a')).toHaveCount(0)
	await expect(lines.nth(5)).toHaveText('Fax')
})

test('the editor shows each as one piece, marks a missing one, and saves the page as written', async ({
	page,
	themeClass,
}) => {
	const { saves } = await openEditor(page, themeClass, PAGE)
	const lines = editorBox(page).locator('> p')
	await expect(lines.nth(0)).toHaveText('Ring 01234 567 now')
	await expect(lines.nth(1)).toHaveText('{{company.phone}}')
	await expect(lines.nth(2)).toHaveText('{{company.fone}}')
	await expect(lines.nth(2).locator('.sf-is-error')).toHaveText('{{company.fone}}')
	await expect(lines.nth(3)).toContainClass('sf-is-error')
	await expect(lines.nth(5).locator('.sf-is-error')).toHaveText('{{company.fax}}')
	// One press of Backspace takes the whole piece.
	await putCursor(page, 2, 'end')
	await page.keyboard.press('Backspace')
	await expect(lines.nth(2)).toHaveText('')
	await page.keyboard.press('ControlOrMeta+z')
	await expect(lines.nth(2)).toHaveText('{{company.fone}}')
	await putCursor(page, 4, 'end')
	await page.keyboard.type(' {{siteTitle}}!')
	await expect(lines.nth(4)).toHaveText('Last A site!')
	await page.keyboard.press('ControlOrMeta+s')
	await expect.poll(() => saves.length).toBe(1)
	expect(saves[0]).toContain('"text":"Last {{siteTitle}}!"')
	expect(saves[0]).toContain('"href":"tel:{{company.phone}}"')
	expect(saves[0]).not.toContain('savedData')
})

test('two open braces list what a line can show, and Enter puts one in', async ({
	page,
	themeClass,
}) => {
	await openEditor(page, themeClass, [paragraph(text('Ring'))])
	await putCursor(page, 0, 'end')
	await page.keyboard.type(' ({{comp')
	const list = page.getByRole('listbox', { name: 'Data' })
	await expect(list.getByRole('option')).toHaveText(['company.phone', 'company.staff'])
	await page.keyboard.press('Enter')
	await expect(list).toHaveCount(0)
	await page.keyboard.type(')')
	await expect(editorBox(page).locator('> p').first()).toHaveText('Ring (01234 567)')
})

test('pasted as text it is a piece, not a link, and copied as text it is as written', async ({
	page,
	themeClass,
}) => {
	await openEditor(page, themeClass, [paragraph(text('Ring '))])
	await setClipboard(page, 'on {{company.phone}} now')
	await putCursor(page, 0, 'end')
	await page.keyboard.press('ControlOrMeta+v')
	const line = editorBox(page).locator('> p').first()
	await expect(line).toHaveText('Ring on 01234 567 now')
	await expect(line.locator('a')).toHaveCount(0)
	await page.keyboard.press('ControlOrMeta+a')
	expect((await copiedText(page)).trim()).toBe('Ring on {{company.phone}} now')
})

test('copied and pasted in the page, it is still the data', async ({ page, themeClass }) => {
	await openEditor(page, themeClass, [
		paragraph(text('A {{company.phone}} b')),
		paragraph(text('To ')),
	])
	await putCursor(page, 0, 'start')
	await page.keyboard.press('Shift+End')
	await page.keyboard.press('ControlOrMeta+c')
	await putCursor(page, 1, 'end')
	await page.keyboard.press('ControlOrMeta+v')
	await expect(editorBox(page).locator('> p').nth(1)).toHaveText('To A 01234 567 b')
	expect((await pageJson(page)).match(/savedData/g)).toHaveLength(2)
})

test('a line made a code block keeps what was written', async ({ page, themeClass }) => {
	await openEditor(page, themeClass, [paragraph(text('Call {{company.phone}} now'))])
	await putCursor(page, 0, 'start')
	await page.keyboard.type('``` ')
	await expect(editorBox(page).locator('pre')).toHaveText('Call {{company.phone}} now')
})

test('the code view shows what is written, and the cursor comes back past it', async ({
	page,
	themeClass,
}) => {
	await openEditor(page, themeClass, [
		paragraph(text('Ring {{company.phone}} or {{siteTitle}} now')),
	])
	await putCursor(page, 0, 'end')
	await page.keyboard.press('ArrowLeft')
	const codeView = page.getByRole('button', { name: 'Code view' })
	await codeView.click()
	const code = editorBox(page)
	await expect(code).toContainText('<p>Ring {{company.phone}} or {{siteTitle}} now</p>')
	// It has the keys a moment after it shows.
	await expect(code).toBeFocused()
	await page.keyboard.type('X')
	await expect(code).toContainText('noXw')
	await codeView.click()
	const line = editorBox(page).locator('> p').first()
	await expect(line).toHaveText('Ring 01234 567 or A site noXw')
	await expect(editorBox(page)).toBeFocused()
	await page.keyboard.type('Y')
	await expect(line).toHaveText('Ring 01234 567 or A site noXYw')
})

test('an entry added in another tab shows on coming back', async ({ page, themeClass }) => {
	const { data } = await openEditor(page, themeClass, [paragraph(text('Open {{hours}}'))])
	const line = editorBox(page).locator('> p').first()
	await expect(line.locator('.sf-is-error')).toHaveText('{{hours}}')
	data['hours'] = '9 to 5'
	await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
	await expect(line).toHaveText('Open 9 to 5')
	await expect(line.locator('.sf-is-error')).toHaveCount(0)
})

test('one picked in bold, or in a link, is bold or in the link', async ({ page, themeClass }) => {
	await openEditor(page, themeClass, [
		paragraph(text('Ring us', { type: 'bold' })),
		paragraph(text('Ring us', link('/contact'))),
	])
	const lines = editorBox(page).locator('> p')
	for (const [line, element] of ['strong', 'a'].entries()) {
		await putCursor(page, line, 'start')
		for (const _letter of 'Ring ') await page.keyboard.press('ArrowRight')
		await page.keyboard.type('{{phone')
		await page.keyboard.press('Enter')
		await expect(lines.nth(line).locator(element)).toHaveCount(1)
		await expect(lines.nth(line).locator(element)).toHaveText('Ring 01234 567us')
	}
})

test('a line joined to a code block, and cells made code, keep what was written', async ({
	page,
	themeClass,
}) => {
	const cell = (words: string) => ({
		type: 'tableCell',
		content: [paragraph(text(words))],
	})
	await openEditor(page, themeClass, [
		{ type: 'codeBlock', content: [{ type: 'text', text: 'let a' }] },
		paragraph(text('Ring {{company.phone}} now')),
		{
			type: 'table',
			content: [
				{ type: 'tableRow', content: ['A {{siteTitle}}', 'B {{siteTitle}}'].map(cell) },
			],
		},
	])
	await putCursor(page, 1, 'start')
	await page.keyboard.press('Backspace')
	const blocks = editorBox(page).locator('pre')
	await expect(blocks).toHaveText(['let aRing {{company.phone}} now'])
	await page.evaluate(() => {
		const { editor } = document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
		const cells: number[] = []
		editor!.state.doc.descendants((node, pos) => {
			if (node.type.name === 'tableCell') cells.push(pos)
		})
		const [anchorCell, headCell] = cells
		editor!
			.chain()
			.setCellSelection({ anchorCell: anchorCell!, headCell: headCell! })
			.toggleNode('codeBlock', 'paragraph')
			.run()
	})
	await expect(blocks).toHaveText([
		'let aRing {{company.phone}} now',
		'A {{siteTitle}}',
		'B {{siteTitle}}',
	])
})

test('copied, it is its value for another program, and still the data in code', async ({
	page,
	themeClass,
}) => {
	await openEditor(page, themeClass, [
		{ type: 'codeBlock', content: [{ type: 'text', text: 'let a ' }] },
		paragraph(text('Ring {{company.phone}} now')),
	])
	await putCursor(page, 1, 'start')
	await page.keyboard.press('Shift+End')
	await page.keyboard.press('ControlOrMeta+x')
	await putCursor(page, 0, 'end')
	await page.keyboard.press('ControlOrMeta+v')
	await expect(editorBox(page).locator('pre')).toHaveText('let a Ring {{company.phone}} now')
	// Another program's own box, which takes formatting.
	await page.evaluate(() => {
		const box = document.createElement('div')
		box.id = 'another-program'
		box.contentEditable = 'true'
		document.body.append(box)
		box.focus()
	})
	await page.keyboard.press('ControlOrMeta+v')
	await expect(page.locator('#another-program')).toHaveText('Ring 01234 567 now')
})
