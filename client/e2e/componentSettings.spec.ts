import type { Page } from '@playwright/test'
import { SITE_DATA_ID } from '@sitefreq/shared/pageDocument'
import { expect, test } from './fixtures'
import {
	fakeReplies,
	PROGRESS_BAR,
	settle,
	SITE_NAV,
	steadyRequests,
	storedPage,
	useTheme,
	type Json,
} from './helpers'

// A component's settings on a page (T-003), read from its types: written by hand or from the site's saved
// data, and never given to it where they don't fit. The test site's components (test-site/src/settings.ts).
// No check can sign in, so the admin's session and the calls are faked.

const COLUMNS = '13c6b633-ee82-4bc9-951d-fc52b933eec9'
const COVER = '7f0b8f26-3f14-4d3e-9a2b-c1d5e8f47b90'
const TEAM_LIST = '7a4c9e15-2d8b-4b36-8f07-c1e5a3d96b42'
const TEAM_BOX = 'c83f5b20-6e9d-4a71-b254-9d0e7f1a8c36'

const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const AL = { name: 'Al', role: 'Baker' }
const JO = { name: 'Jo', role: 'Cook' }
const NO_ROLE = [AL, { name: 'Jo' }]

/** A page of the site with its own components, whose saved data can be changed as another tab would. */
async function site(page: Page, content: Json[]) {
	const data: Record<string, Json> = {
		siteTitle: 'A site',
		mainMenu: [{ title: 'About', to: '/about' }],
		team: [AL],
		footer_menu: [{ title: 'Privacy', to: '/privacy' }],
		raised: 3200,
	}
	const saves: string[] = []
	const stored = { pageId: 5, version: 1, frameId: null, isFrame: false, imageUrl: null }
	await steadyRequests(page)
	await page.route('**/*', async (route) => {
		if (route.request().resourceType() !== 'document') return route.fallback()
		const answer = await route.fetch()
		const body = (await answer.text()).replace(
			new RegExp(`(<script[^>]*id="${SITE_DATA_ID}"[^>]*>).*?(</script>)`, 's'),
			(_all, start: string, end: string) => start + JSON.stringify(data) + end,
		)
		return route.fulfill({ response: answer, body })
	})
	const page5 = { ...storedPage('team', 'Team', content), ...stored, frame: null }
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'publicSiteData.get': () => JSON.stringify(data),
		'Pages.getBySlug': page5,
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
	await page.goto('/editor/team?settings=own-component')
	await editorBox(page).waitFor()
	await useTheme(page, themeClass)
	await settle(page)
	return made
}
const toolbar = (page: Page) => page.locator('.floating-toolbar')
const attributes = (page: Page) => toolbar(page).getByRole('button', { name: /^Attributes/ })
const panel = (page: Page) => page.locator('.toolbar-panel:popover-open')
const undrawn = (page: Page, tag: string) => editorBox(page).getByText(tag, { exact: true })
const PROBLEM = /(^|\s)sf-is-error(\s|$)/

test('a list is given by hand or from saved data, and one that does not fit is not', async ({
	page,
	themeClass,
}) => {
	const { data } = await openEditor(page, themeClass, [
		{ type: TEAM_LIST, attrs: { team: JSON.stringify([JO]) } },
		{ type: TEAM_LIST, attrs: { team: '{{team}}' } },
		{ type: TEAM_LIST, attrs: { team: JSON.stringify(NO_ROLE) } },
		{ type: TEAM_BOX, attrs: { team: '{{team}}' }, content: [paragraph('In the box')] },
		{ type: TEAM_BOX, content: [paragraph('In a box with no team')] },
		{ type: COLUMNS, attrs: { columns: '9' }, content: [paragraph('In columns')] },
	])
	const editor = editorBox(page)
	await expect(editor.getByRole('listitem')).toHaveText(['Jo, Cook', 'Al, Baker'])
	const held = editor.locator('[data-node-view-wrapper]').filter({ hasText: /^team-list$/ })
	await expect(held).toHaveCount(1)
	await expect(held).toHaveClass(PROBLEM)
	await expect(undrawn(page, 'team-box')).toBeVisible()
	await expect(editor.getByText('In a box with no team')).toBeVisible()
	await expect(editor.locator('.sl-columns')).toHaveClass(PROBLEM)

	// Changed on the Data page in another tab: read again on coming back to this one.
	data['team'] = NO_ROLE
	await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
	await expect(held).toHaveCount(2)
	// It takes only names, so it still has all it needs.
	await expect(editor.getByText('Al and Jo')).toBeVisible()
	data['team'] = [AL, JO]
	await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
	await expect(editor.getByRole('listitem')).toHaveText(['Jo, Cook', 'Al, Baker', 'Jo, Cook'])
})

test('the panel says what is wrong and where, and putting it right draws the block', async ({
	page,
	themeClass,
}) => {
	const { saves } = await openEditor(page, themeClass, [
		paragraph('Above'),
		{ type: TEAM_BOX, content: [paragraph('Inside')] },
	])
	await undrawn(page, 'team-box').click()
	await attributes(page).click()
	await expect(panel(page)).toContainText("It needs team. Visitors don't see this block")
	await panel(page).getByRole('button', { name: 'Add team' }).click()
	const field = panel(page).getByRole('textbox', { name: 'team' })
	await field.click()
	await page.keyboard.insertText('[{ "name": "Al" }, {}]')
	await expect(panel(page)).toContainText('team, item 2 has no name.')
	await expect(undrawn(page, 'team-box')).toBeVisible()

	await field.click()
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.insertText('{{team}}')
	await expect(editorBox(page).getByText('Al', { exact: true })).toBeVisible()
	await expect(undrawn(page, 'team-box')).toHaveCount(0)
	await expect(editorBox(page).getByText('Inside')).toBeVisible()
	await expect(field).toHaveText('{{team}}')

	await page.getByRole('button', { name: /^Save/ }).click()
	await expect.poll(() => saves.length).toBe(1)
	expect(JSON.parse(saves[0]!).content[1].attrs.team).toBe('{{team}}')
})

test('undo takes a block back to its box and out of it again, one in another block too', async ({
	page,
	themeClass,
}) => {
	await openEditor(page, themeClass, [
		{
			type: COLUMNS,
			content: [
				{ type: TEAM_BOX, attrs: { team: '{{team}}' }, content: [paragraph('Inside')] },
			],
		},
	])
	const editor = editorBox(page)
	const boxAt = await editor.getByText('Inside').evaluate((el) => {
		const { editor } = el.closest<HTMLElement & { editor: any }>('.tiptap')!
		const $pos = editor.state.doc.resolve(editor.view.posAtDOM(el, 0))
		const at = $pos.before(2)
		editor.view.dispatch(editor.state.tr.setNodeAttribute(at, 'team', null))
		return at
	})
	expect(boxAt).toBe(1)
	await expect(undrawn(page, 'team-box')).toBeVisible()
	await expect(editor.getByText('Inside')).toBeVisible()
	await editor.getByText('Inside').click()
	await page.keyboard.press('ControlOrMeta+z')
	await expect(undrawn(page, 'team-box')).toHaveCount(0)
	await expect(editor.getByText('Al', { exact: true })).toBeVisible()
	await page.keyboard.press('ControlOrMeta+Shift+z')
	await expect(undrawn(page, 'team-box')).toBeVisible()
	await page.keyboard.type('!')
	await expect(editor.getByText('Inside')).toContainText('!')
})

test("a choice keeps its list; what it can't show has a text box", async ({ page, themeClass }) => {
	await openEditor(page, themeClass, [
		{ type: COLUMNS, attrs: { columns: 3 }, content: [paragraph('Three')] },
		{ type: COLUMNS, attrs: { columns: '9' }, content: [paragraph('Nine')] },
	])
	const columns = editorBox(page).locator('.sl-columns')
	const openPanelOf = async (at: number) => {
		await columns.nth(at).evaluate((el) => {
			const { editor } = el.closest<HTMLElement & { editor: any }>('.tiptap')!
			const pos = editor.view.posAtDOM(el, 0) - 1
			editor.chain().focus().setNodeSelection(pos).run()
		})
		await attributes(page).click()
	}
	await openPanelOf(0)
	const choice = panel(page).getByRole('combobox', { name: 'columns' })
	await expect(choice.locator('option:checked')).toHaveText('3')
	await choice.selectOption({ label: '4' })
	await expect(columns.nth(0)).toHaveAttribute('style', /--sl-cols: repeat\(4,/)
	await page.keyboard.press('Escape')

	await openPanelOf(1)
	await expect(panel(page)).toContainText('columns is 9: it takes 2, 3 or 4.')
	const typed = panel(page).getByRole('textbox', { name: 'columns' })
	await expect(typed).toHaveValue('9')
	// Its box stays as it is while it's written in, right or emptied.
	await typed.fill('3')
	await expect(columns.nth(1)).not.toHaveClass(PROBLEM)
	await expect(typed).toBeFocused()
	await typed.fill('')
	await expect(columns.nth(1)).toHaveAttribute('style', /--sl-cols: repeat\(2,/)
	await expect(typed).toBeFocused()
	await page.keyboard.press('Escape')
	await openPanelOf(1)
	await expect(typed).toHaveCount(0)
})

test('a yes or no written as saved data is emptied as text, and one not set is a tick box', async ({
	page,
	themeClass,
}) => {
	await openEditor(page, themeClass, [
		{ type: TEAM_BOX, attrs: { team: '{{team}}', loud: '{{gone}}' } },
	])
	await editorBox(page).getByText('Al', { exact: true }).click()
	await attributes(page).click()
	const typed = panel(page).getByRole('textbox', { name: 'loud' })
	await expect(typed).toHaveValue('{{gone}}')
	await typed.fill('')
	await expect(panel(page)).not.toContainText('loud is')
	await expect(typed).toHaveValue('')
	await page.keyboard.press('Escape')
	await attributes(page).click()
	await panel(page).getByRole('button', { name: 'Add loud' }).click()
	const tick = panel(page).getByRole('checkbox', { name: 'loud' })
	await expect(tick).not.toBeChecked()
	await tick.check()
	await expect(editorBox(page).locator('section')).toHaveAttribute('data-loud', 'true')
	await expect(tick).toBeChecked()
})

test('the code view shows settings as they were written, marks what is wrong, and takes it', async ({
	page,
	themeClass,
}) => {
	const written = JSON.stringify(NO_ROLE)
	await openEditor(page, themeClass, [
		{ type: TEAM_LIST, attrs: { team: written } },
		{ type: COLUMNS, attrs: { columns: '{{gone}}' }, content: [paragraph('Text')] },
	])
	const codeView = page.getByRole('button', { name: 'Code view' })
	await codeView.click()
	const code = editorBox(page)
	await expect(code).toContainText('columns="{{gone}}"')
	await expect(code).toContainText(`team='${written}'`)
	const titles = () =>
		code.locator('.code-problem').evaluateAll((marks) => [
			...new Set(marks.map((mark) => mark.getAttribute('title'))),
		])
	await expect.poll(titles).toEqual([
		"team, item 2 has no role. Visitors don't see this block until it's right.",
		"columns is {{gone}}, and the site's data has nothing there.",
	])
	await code.click()
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.insertText('<layout-columns columns="7"><p>Seven</p></layout-columns>')
	await codeView.click()
	await expect(codeView).toHaveAttribute('aria-pressed', 'false')
	await expect(editorBox(page).locator('.sl-columns')).toHaveClass(PROBLEM)
})

test('a visitor sees what fits, and a second nav with a menu and a name of its own', async ({
	page,
	themeClass,
}) => {
	const link = { title: 'By hand', to: 'tel:{{phone}}' }
	const { data } = await site(page, [
		{ type: SITE_NAV, attrs: { menu: '{{footer_menu}}', label: 'Footer' } },
		{ type: SITE_NAV, attrs: { menu: JSON.stringify([link]) } },
		{ type: TEAM_LIST, attrs: { team: '{{team}}' } },
		{ type: TEAM_LIST, attrs: { team: JSON.stringify(NO_ROLE) } },
		{ type: TEAM_BOX, content: [paragraph('Not seen')] },
		{ type: COLUMNS, attrs: { columns: '9' }, content: [paragraph('Last')] },
	])
	data['phone'] = '01772'
	await page.goto('/team?settings=own-component')
	const content = page.locator('.page-document').filter({ hasText: 'Last' })
	await content.first().waitFor()
	await useTheme(page, themeClass)
	const nav = (name: string) => page.getByRole('navigation', { name, exact: true })
	await expect(nav('Footer').getByRole('link', { name: 'Privacy' })).toHaveAttribute(
		'href',
		'/privacy',
	)
	await expect(nav('Main').getByRole('link', { name: 'By hand' })).toHaveAttribute(
		'href',
		'tel:01772',
	)
	await expect(page.getByText('Al, Baker')).toBeVisible()
	await expect(page.getByText('Jo')).toHaveCount(0)
	await expect(page.getByText('Not seen')).toHaveCount(0)
	await expect(page.locator('team-list, team-box')).toHaveCount(0)
})

test('a progress bar shows a number out of its most, which can be saved data, and has a width', async ({
	page,
	themeClass,
}) => {
	await site(page, [
		{ type: PROGRESS_BAR, attrs: { value: '{{raised}}', max: '5000', label: 'Raised so far' } },
		{ type: PROGRESS_BAR, attrs: { value: '30', label: 'Places taken' } },
		{ type: PROGRESS_BAR, attrs: { value: '30', max: '0', label: 'Out of nothing' } },
		{ type: PROGRESS_BAR, attrs: { value: '30' } },
		{
			type: COVER,
			content: [{ type: PROGRESS_BAR, attrs: { value: '1', label: 'In a cover' } }],
		},
		{ type: COLUMNS, attrs: { columns: '2' }, content: [paragraph('Last')] },
	])
	await page.goto('/team?settings=own-component')
	await page.locator('.page-document').filter({ hasText: 'Last' }).first().waitFor()
	await useTheme(page, themeClass)
	const bar = (name: string) => page.getByRole('progressbar', { name, exact: true })
	await expect(bar('Raised so far')).toHaveAttribute('aria-valuenow', '64')
	await expect(bar('Places taken')).toHaveAttribute('aria-valuenow', '30')
	// A most it doesn't take gives way to its own, 100.
	await expect(bar('Out of nothing')).toHaveAttribute('aria-valuenow', '30')
	// One without its name isn't shown.
	await expect(page.getByRole('progressbar')).toHaveCount(4)
	// In a box as wide as what's in it, it has a width of its own.
	expect((await bar('In a cover').boundingBox())?.width).toBeGreaterThan(100)
})
