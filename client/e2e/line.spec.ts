import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import {
	box,
	breakpoints,
	columnCount,
	openTests,
	pageWidth,
	setShellWidth,
	shellWidths,
} from './helpers'

// The editor shows its document in the page shell, an inset, as a stored page does, and the
// document's own blocks are the inset's items (docs/design-system/essentials/side-margins.md,
// "Side margins and full-width boxes"). Each check puts references in the shell itself, beside the document, and every case
// on the test page ("The page's line") has to sit exactly where its reference does. Run in several
// shells: the page, a card used as the shell (its padding is the margin), that card inside a page,
// a page margin that grows with the screen, and right to left. Besides the usual widths, one puts
// the document at exactly sm: a block that bleeds is still wider there, so what it holds must not
// stack yet. A block set to bleed from inside a Stack (padded too) or Columns that have stacked
// sits as the shell's own does; side by side it stays in its column, and a centred column, a
// Card, a row aligned sideways and a scroll area stop it.

const SHELLS = [
	{ name: 'the page shell' },
	{ name: 'a card used as the shell', card: true },
	{ name: 'a card shell inside a page', card: true, inPage: true },
	{ name: 'a page margin that grows with the screen', fluidMargin: true },
	{ name: 'right to left', rtl: true },
]

// Where each case should sit: the reference that's the shell's own item, by id.
const SAME_AS = {
	'line-paragraph': 'ref-line',
	'line-image': 'ref-bleed',
	'line-block-bleed': 'ref-bleed',
	'line-card-bleed': 'ref-bleed',
	'line-code-bleed': 'ref-bleed',
	'line-video-bleed': 'ref-bleed',
	'line-columns-bleed': 'ref-bleed',
	'line-component-columns-bleed': 'ref-bleed',
	'line-bar-text': 'ref-bar-text',
	'line-band-text': 'ref-band-text',
	'line-card-band-text': 'ref-band-text',
	'line-component-band-text': 'ref-band-text',
	'line-stack-image': 'ref-bleed',
	'line-stack-bar-text': 'ref-bar-text',
	'line-stack-band-text': 'ref-band-text',
	'line-stack-deeper': 'ref-bleed',
}

// A block set to bleed in Columns, by the Columns it's in.
const IN_COLUMNS = {
	'line-stacked-bleed': 'line-stacked-columns',
	'line-component-stacked-bleed': 'line-component-stacked-columns',
}

// Blocks set to bleed that something between stops: they never reach the edges.
const STOPPED = ['line-stop-center', 'line-stop-raised', 'line-stop-aligned', 'line-stop-scroll']

// A full-bleed box and a bar set to bleed in Columns: side by side, their content sits in them as
// it does in the ones beside them that don't bleed; stacked, as the shell's own.
const STOPPED_LINES = [
	{ id: 'line-stopped-band', twin: 'line-own-band', ref: 'ref-band-text' },
	{ id: 'line-stopped-bar', twin: 'line-own-bar', ref: 'ref-bar-text' },
]

const COLUMNS = [
	'line-columns',
	'line-columns-in-bleed',
	'line-columns-bleed',
	'line-component-columns',
	'line-component-columns-bleed',
]

async function setUpShell(page: Page, shell: (typeof SHELLS)[number]): Promise<void> {
	await page.evaluate((shell) => {
		const doc = document.querySelector('.tiptap.page-document')!
		const pageShell = doc.closest<HTMLElement>('.page-shell')!
		if (shell.card) pageShell.classList.add('sf-depth-1')
		if (shell.inPage) {
			const outer = document.createElement('div')
			outer.className = 'sl-inset'
			pageShell.before(outer)
			outer.append(pageShell)
		}
		if (shell.fluidMargin)
			document.documentElement.style.setProperty(
				'--sf-spacing_page',
				'clamp(1rem, 6vw, 5rem)',
			)
		if (shell.rtl) pageShell.dir = 'rtl'
		pageShell.insertAdjacentHTML(
			'afterbegin',
			`<p id="ref-line">On the line</p>
			<div id="ref-bleed" class="sl-bleed">Edge to edge</div>
			<div class="sl-bleed sl-inset-line sf-depth-1"><p id="ref-bar-text">On the line</p></div>
			<div class="sl-bleed sl-inset sf-depth-1"><p id="ref-band-text">On the line</p></div>
			<div class="sl-stack"><div id="never-stacks" class="sl-columns sl-collapse-lg">
				<div id="never-stacks-bleed" class="sl-bleed">In its column</div><p>Beside it</p>
			</div></div>`,
		)
	}, shell)
}

for (const shell of SHELLS)
	test(`a document's blocks sit as the inset's own items: ${shell.name}`, async ({
		page,
		themeClass,
	}) => {
		await openTests(page, themeClass)
		await setUpShell(page, shell)
		const { sm } = breakpoints() as { sm: number }
		await setShellWidth(page, sm)
		const documentAtSm = { name: 'the document at sm', px: sm + (sm - (await pageWidth(page))) }

		for (const width of [...shellWidths(), documentAtSm]) {
			await setShellWidth(page, width.px)
			const at = `${shell.name}, ${width.name}`
			if (width === documentAtSm)
				expect(
					await pageWidth(page),
					`${at}: the document isn't over sm`,
				).toBeLessThanOrEqual(sm)

			const line = await box(page.locator('#ref-line'))
			const edges = await box(page.locator('#ref-bleed'))
			expect(line.left - edges.left, `${at}: the shell has a margin`).toBeGreaterThan(1)
			const sides = (b: typeof edges) => `${Math.round(b.left)}–${Math.round(b.right)}`

			for (const [id, ref] of Object.entries(SAME_AS)) {
				const [block, want] = [
					await box(page.locator(`#${id}`)),
					await box(page.locator(`#${ref}`)),
				]
				expect
					.soft(
						Math.max(
							Math.abs(block.left - want.left),
							Math.abs(block.right - want.right),
						),
						`${at}: #${id} (${sides(block)}) sits where #${ref} does (${sides(want)})`,
					)
					.toBeLessThanOrEqual(1)
			}

			for (const [id, columnsId] of Object.entries(IN_COLUMNS)) {
				const [block, columns] = [
					await box(page.locator(`#${id}`)),
					page.locator(`#${columnsId}`),
				]
				if ((await columnCount(columns)) === 1)
					expect
						.soft(
							Math.max(
								Math.abs(block.left - edges.left),
								Math.abs(block.right - edges.right),
							),
							`${at}: #${id} (${sides(block)}), its Columns stacked, reaches the edges (${sides(edges)})`,
						)
						.toBeLessThanOrEqual(1)
				else {
					const around = await box(columns)
					expect
						.soft(
							block.left >= around.left - 1 && block.right <= around.right + 1,
							`${at}: #${id} (${sides(block)}), its Columns side by side, stays in them (${sides(around)})`,
						)
						.toBe(true)
				}
			}
			for (const id of STOPPED) {
				const block = await box(page.locator(`#${id}`))
				expect
					.soft(
						block.left > edges.left + 1 && block.right < edges.right - 1,
						`${at}: #${id} (${sides(block)}) is stopped short of the edges (${sides(edges)})`,
					)
					.toBe(true)
			}

			const stacked = (await columnCount(page.locator('#line-stopped-columns'))) === 1
			for (const { id, twin, ref } of STOPPED_LINES) {
				const [text, want] = [
					await box(page.locator(`#${id}-text`)),
					await box(page.locator(`#${stacked ? ref : `${twin}-text`}`)),
				]
				const [from, twinFrom] = stacked
					? [
							{ left: 0, right: 0 },
							{ left: 0, right: 0 },
						]
					: [await box(page.locator(`#${id}`)), await box(page.locator(`#${twin}`))]
				expect
					.soft(
						Math.max(
							Math.abs(text.left - from.left - (want.left - twinFrom.left)),
							Math.abs(text.right - from.right - (want.right - twinFrom.right)),
						),
						stacked
							? `${at}: #${id}'s content (${sides(text)}), its Columns stacked, sits where #${ref} does (${sides(want)})`
							: `${at}: #${id}'s content (${sides(text)}), its Columns side by side, sits in it as #${twin}'s does`,
					)
					.toBeLessThanOrEqual(1)
			}
			// Columns whose width the site doesn't have (lg) never stack, so a block set to bleed
			// stays in its column.
			const [never, neverColumns] = [
				await box(page.locator('#never-stacks-bleed')),
				await box(page.locator('#never-stacks')),
			]
			expect
				.soft(
					never.left >= neverColumns.left - 1 && never.width < neverColumns.width / 2 + 1,
					`${at}: in Columns whose width the site doesn't have, #never-stacks-bleed (${sides(never)}) stays in its column (Columns ${sides(neverColumns)})`,
				)
				.toBe(true)
			const [squeezed, twin] = [
				await box(page.locator('#line-squeeze-bleed')),
				await box(page.locator('#line-squeeze-twin')),
			]
			expect
				.soft(
					Math.abs(squeezed.width - twin.width),
					`${at}: in a row that narrows its items, one set to bleed (${Math.round(squeezed.width)}px) is as wide as its twin (${Math.round(twin.width)}px)`,
				)
				.toBeLessThanOrEqual(1)

			for (const id of COLUMNS) {
				const own = (await box(page.locator(`#${id}`))).width
				expect
					.soft(
						(await columnCount(page.locator(`#${id}`))) === 1,
						`${at}: #${id} stacks exactly when it (${Math.round(own)}px) is at or below sm (${sm}px)`,
					)
					.toBe(own <= sm)
			}

			expect(
				await page.evaluate(
					() =>
						document.documentElement.scrollWidth
						<= document.documentElement.clientWidth,
				),
				`${at}: nothing sticks out sideways`,
			).toBe(true)
		}
	})
