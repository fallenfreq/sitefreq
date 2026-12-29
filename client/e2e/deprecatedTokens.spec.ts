import type { Locator, Page } from '@playwright/test'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import { openTests, selectBlock, settle } from './helpers'

// A token this release deprecates isn't offered, but a block or text already wearing it shows it,
// marked "(deprecated)", as what's set, until another pick replaces it (T-206). Every tool, for
// blocks and, where it sets text's looks too, for text.

// The site's own token list, as the API serves it, with these tokens marked deprecated.
async function deprecate(page: Page, names: readonly string[]) {
	await page.route('**/trpc/**', async (route) => {
		if (!route.request().url().includes('themes.listEnabledTokens')) return route.fallback()
		const answers: unknown = await (await route.fetch()).json()
		const marked = JSON.parse(JSON.stringify(answers), (_key, value: unknown) =>
			value && typeof value === 'object' && 'name' in value && names.includes(`${value.name}`)
				? { ...value, deprecated: true }
				: value,
		)
		return route.fulfill({ json: marked })
	})
}

const toolbar = (page: Page) => page.locator('.floating-toolbar')
const panel = (page: Page) => page.locator('.toolbar-panel:popover-open')

const setPage = (page: Page, html: string) =>
	page.evaluate((html) => {
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.commands.setContent(html)
	}, html)

/** Select these words of the block with id `t`, as a range of text. */
const selectWords = async (page: Page, words: string) => {
	await page.evaluate((words) => {
		const editor =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
		editor.state.doc.descendants((node, pos) => {
			if (node.attrs?.['id'] !== 't') return
			const from = pos + 1 + node.textContent.indexOf(words)
			editor
				.chain()
				.focus()
				.setTextSelection({ from, to: from + words.length })
				.run()
		})
	}, words)
	await settle(page)
}

// Where a choice is, in an open tool: a chip by its words, a swatch by its tooltip, an option of a
// row in the Attributes panel by its label; within one section of the Font tool where names repeat.
type Find = (tool: Locator) => Locator
const section = (tool: Locator, name?: string) =>
	name ? tool.locator('.fp-section').filter({ hasText: name }) : tool
const chip =
	(name: string, sectionName?: string): Find =>
	(tool) =>
		section(tool, sectionName).getByRole('button', { name, exact: true })
const swatch =
	(title: string): Find =>
	(tool) =>
		tool.getByTitle(title, { exact: true })
const selected =
	(find: Find): Find =>
	(tool) =>
		find(tool).and(tool.locator('.sf-on-selected'))
const click = (find: Find) => (tool: Locator) => find(tool).click()

interface Case {
	tool: string
	deprecated: string
	html: string
	/** Words of the block to select, for text's looks; none: the block is selected whole. */
	words?: string
	/** What shows the deprecated value as the one set. */
	set: Find
	/** Pick another value. */
	pick: (tool: Locator) => Promise<void>
}

const CASES: Case[] = [
	{
		tool: 'Corners',
		deprecated: '--sf-radius-1',
		html: '<p id="t" class="sf-radius-1">A block</p>',
		set: selected(chip('1 (deprecated)')),
		pick: click(chip('2')),
	},
	{
		tool: 'Shadow',
		deprecated: '--sf-shadow-md',
		html: '<p id="t" class="sf-shadow-md">A block</p>',
		set: selected(chip('md (deprecated)')),
		pick: click(chip('lg')),
	},
	{
		tool: 'Font',
		deprecated: '--sf-font-2',
		html: '<p id="t" class="sf-font-2">A block</p>',
		set: selected(swatch('2 (deprecated)')),
		pick: click(swatch('1')),
	},
	{
		tool: 'Font',
		deprecated: '--sf-text-lg',
		html: '<p id="t" class="sf-text-lg">A block</p>',
		set: selected(chip('lg (deprecated)')),
		pick: click(chip('xl')),
	},
	{
		tool: 'Font',
		deprecated: '--sf-text-lg',
		html: '<p id="t">Some <span class="sf-text-lg">large</span> words</p>',
		words: 'large',
		set: selected(chip('lg (deprecated)')),
		pick: click(chip('xl')),
	},
	{
		tool: 'Font',
		deprecated: '--sf-leading-snug',
		html: '<p id="t" class="sf-leading-snug">A block</p>',
		set: selected(chip('snug (deprecated)')),
		pick: click(chip('tight', 'line height')),
	},
	{
		tool: 'Font',
		deprecated: '--sf-tracking-wide',
		html: '<p id="t" class="sf-tracking-wide">A block</p>',
		set: selected(chip('wide (deprecated)')),
		pick: click(chip('tight', 'letter spacing')),
	},
	{
		tool: 'Colour',
		deprecated: '--sf-primary-5',
		html: '<p id="t" class="sf-bg-primary-5">A block</p>',
		set: selected(swatch('5 (deprecated)')),
		pick: click(swatch('7')),
	},
	{
		tool: 'Colour',
		deprecated: '--sf-danger',
		html: '<p id="t">Some <span class="sf-color-danger">red</span> words</p>',
		words: 'red',
		set: selected(swatch('danger (deprecated)')),
		pick: click(swatch('success')),
	},
	{
		tool: 'Colour',
		deprecated: '--sf-alpha-3',
		html: '<p id="t" class="sf-bg-primary-5 sf-bg-alpha-3">A block</p>',
		set: (tool) => tool.locator('.cp-alpha-val', { hasText: '(deprecated)' }),
		// All the way to solid.
		pick: async (tool) => {
			const slider = tool.getByRole('slider')
			await slider.fill(`${await slider.getAttribute('max')}`)
		},
	},
	{
		tool: 'Attributes',
		deprecated: '--sf-spacing-md',
		html: '<layout-card id="t" class="sf-padding-md"><p>In a Card</p></layout-card>',
		set: (tool) =>
			tool
				.getByLabel('padding', { exact: true })
				.locator('option:checked', { hasText: 'md (deprecated)' }),
		pick: async (tool) => {
			await tool.getByLabel('padding', { exact: true }).selectOption({ label: 'lg' })
		},
	},
]

for (const { tool, deprecated, html, words, set, pick } of CASES) {
	test(`${tool} shows ${deprecated} where ${words ? 'text' : 'a block'} wears it, marked, until another pick`, async ({
		page,
		themeClass,
	}) => {
		await deprecate(page, [deprecated])
		await openTests(page, themeClass)
		await setPage(page, html)
		if (words) await selectWords(page, words)
		else await selectBlock(page, 't')
		const button =
			tool === 'Attributes'
				? toolbar(page).getByRole('button', { name: /^Attributes/ })
				: toolbar(page).getByRole('button', { name: tool, exact: true })
		await button.click()
		const open = panel(page)
		await expect(open).toBeVisible()
		await expect(set(open)).toHaveCount(1)
		await pick(open)
		// Nowhere in the tool once left, its tooltips and options included.
		await expect.poll(() => open.innerHTML()).not.toContain('(deprecated)')
	})
}

test('a deprecated value is not offered where none is worn', async ({ page, themeClass }) => {
	await deprecate(page, ['--sf-radius-1'])
	await openTests(page, themeClass)
	await setPage(page, '<p id="t">A block</p>')
	await selectBlock(page, 't')
	await toolbar(page).getByRole('button', { name: 'Corners', exact: true }).click()
	await expect(panel(page).getByRole('button')).toHaveText(['none', '0', '2', '3', 'full'])
})

test("a size doesn't bring a deprecated line height with it", async ({ page, themeClass }) => {
	await deprecate(page, ['--sf-leading-snug'])
	await openTests(page, themeClass)
	await setPage(page, '<p id="t">A block</p>')
	await selectBlock(page, 't')
	await toolbar(page).getByRole('button', { name: 'Font', exact: true }).click()
	const block = page.locator('#t')
	// 2xl brings snug, which is deprecated: the line height is left unset, as with no size.
	await panel(page).getByRole('button', { name: '2xl', exact: true }).click()
	await expect(block).toHaveClass(/sf-text-2xl/)
	await expect(block).not.toHaveClass(/sf-leading-/)
	// lg brings relaxed, which isn't.
	await panel(page).getByRole('button', { name: 'lg', exact: true }).click()
	await expect(block).toHaveClass(/sf-text-lg sf-leading-relaxed/)
})
