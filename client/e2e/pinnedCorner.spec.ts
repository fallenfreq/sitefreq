import { expect, test } from './fixtures'
import { openTests, pixelAt, steadyRequests, useTheme } from './helpers'

// What's pinned in a scroll area is drawn over its content only, and by how it's pinned: top and
// bottom over left and right, a corner pinned both ways over both (scroll-areas.md). No
// sf-is-overflow-* classes here, so no look a theme draws on a scroll area can hide a fault.

const show = async (
	page: import('@playwright/test').Page,
	html: string,
	themeClass: string | null,
) => {
	await steadyRequests(page)
	await page.goto('/')
	await page.evaluate((cases) => {
		document.body.innerHTML = `<div class="sf sf-depth-1" style="padding: 24px">${cases}</div>`
	}, html)
	await useTheme(page, themeClass)
}

// The text of what's drawn at a point a few pixels into an element.
const drawnAt = (page: import('@playwright/test').Page, selector: string) =>
	page.evaluate((selector) => {
		const r = document.querySelector(selector)!.getBoundingClientRect()
		return document.elementFromPoint(r.x + 6, r.y + 6)?.textContent?.trim()
	}, selector)

for (const [prefix, pinned] of [
	['corner-cells', 'its heading cells pinned'],
	['corner-row', 'its heading row pinned'],
] as const)
	test(`a table's corner heading stays drawn over the headings scrolling under it, ${pinned}`, async ({
		page,
		themeClass,
	}) => {
		await openTests(page, themeClass)
		const area = page.locator(`#${prefix}-area`)
		await area.scrollIntoViewIfNeeded()
		for (const [x, y] of [
			[120, 0],
			[0, 80],
			[120, 80],
		] as const) {
			await area.evaluate((el, [x, y]) => el.scrollTo(x, y), [x, y] as const)
			expect(await drawnAt(page, `#${prefix}-corner`), `scrolled ${x}, ${y}`).toBe('Corner')
		}
	})

test("a scroll area's pinned cells are drawn under a pinned bar outside it", async ({
	page,
	themeClass,
}) => {
	await openTests(page, themeClass)
	await page.locator('#corner-outer-area').scrollIntoViewIfNeeded()
	// The table's corner slides up under the outer scroll area's pinned bar.
	await page.evaluate(() => {
		document.querySelector('#corner-inner-area')!.scrollTo(120, 80)
		const outer = document.querySelector('#corner-outer-area')!
		const bar = document.querySelector('#corner-outer-bar')!.getBoundingClientRect()
		const corner = document.querySelector('#corner-inner-corner')!.getBoundingClientRect()
		outer.scrollTop += corner.y - bar.y
	})
	expect(await drawnAt(page, '#corner-inner-corner')).toBe('Bar')
})

test("a frame's own drawing and controls are drawn over its scroll area", async ({
	page,
	themeClass,
}) => {
	await show(
		page,
		`<style>
			#frame::before { content: ""; position: absolute; left: 0; top: 0; width: 1rem; height: 1rem;
				background: rgb(0, 255, 0); opacity: 1; }
			#frame::after, #frame > .sl-scroll-y { grid-area: 1 / 1; }
			#frame::after { content: ""; align-self: end; width: 1rem; height: 1rem;
				background: rgb(0, 0, 255); opacity: 1; }
		</style>
		<div id="frame" class="sl-scroll-frame" style="width: 24rem">
			<div class="sl-scroll-y" style="height: 10rem; background: rgb(255, 0, 0)">
				<p id="pinned" class="sf sl-pin-top" style="background: rgb(255, 0, 0)">Pinned</p>
				<div style="height: 30rem"></div>
			</div>
			<button id="control" class="sf sl-over sl-align-x-end sl-align-y-start">Copy</button>
		</div>`,
		themeClass,
	)
	// The frame's drawing, read as a pixel.
	const frame = (await page.locator('#frame').boundingBox())!
	const [r, g, b] = await pixelAt(page, frame.x + 4, frame.y + 4)
	expect([r, g, b], "the frame's drawing before the scroll area").toEqual([0, 255, 0])
	expect(
		await pixelAt(page, frame.x + 4, frame.y + frame.height - 4),
		"the frame's drawing in the scroll area's place",
	).toEqual([0, 0, 255])
	expect(await drawnAt(page, '#control'), 'the control over a pinned part').toBe('Copy')
})

test("a table row's cells stay in their columns whatever the theme draws before the row", async ({
	page,
	themeClass,
}) => {
	await show(
		page,
		`<style>#table .sl-pin-top::before { content: ""; position: absolute; }</style>
		<div class="sl-scroll-y" style="height: 6rem">
			<table id="table" class="sf">
				<tr class="sl-pin-top"><th class="sf">Name</th><th class="sf">Size</th></tr>
				<tr><td class="sf">One</td><td class="sf">1</td></tr>
			</table>
		</div>`,
		themeClass,
	)
	const lefts = (row: number) =>
		page.evaluate(
			(row) =>
				[...document.querySelectorAll('#table tr')[row]!.children].map((cell) =>
					Math.round(cell.getBoundingClientRect().left),
				),
			row,
		)
	expect(await lefts(0)).toEqual(await lefts(1))
})
