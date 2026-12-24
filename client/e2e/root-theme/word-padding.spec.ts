import { expect, test } from '../fixtures'
import { near, steadyRequests } from '../helpers'

// How the root theme pads a box of text (seed.ts, wordPadding): wider at its sides than at its
// top and bottom, and on one line as tall as the same box set to a single line, while wrapped
// lines keep their line height. A box holding only an icon, the switch and a card keep even
// padding, and a box on the page's surface with no size has none.

const CASES = `
	<button id="button" class="sf">Save</button>
	<button id="button-single" class="sf sf-single-line">Save</button>
	<blockquote id="quote" class="sf sf-depth-1"><p>One line</p></blockquote>
	<blockquote id="quote-single" class="sf sf-depth-1 sf-single-line"><p>One line</p></blockquote>
	<blockquote id="quote-two" class="sf sf-depth-1"><p>One line<br />Two lines</p></blockquote>
	<div id="card" class="sf-depth-1 sf-size-xs">A card</div>
	<p id="plain" class="sf-depth-0">On the page's surface</p>`

test('a box of text has wider sides than top and bottom, and one line of it is as tall as a single line', async ({
	page,
}) => {
	await steadyRequests(page)
	await page.goto('/')
	await page.evaluate((html) => {
		const cases = document.createElement('div')
		cases.className = 'sl-stack sl-align-x-start'
		cases.innerHTML = html
		document.body.prepend(cases)
	}, CASES)
	const measure = (id: string) =>
		page.locator(`#${id}`).evaluate((box) => {
			const style = getComputedStyle(box)
			return {
				top: parseFloat(style.paddingTop),
				side: parseFloat(style.paddingLeft),
				height: box.getBoundingClientRect().height,
				lineHeight: parseFloat(style.lineHeight),
			}
		})

	for (const id of ['button', 'quote']) {
		const box = await measure(id)
		expect.soft(box.side, `${id}: its sides wider than its top`).toBeGreaterThan(box.top)
		near(box.height, (await measure(`${id}-single`)).height, `${id}: one line`)
	}
	const quote = await measure('quote')
	near((await measure('quote-two')).height, quote.height + quote.lineHeight, 'quote: two lines')

	const card = await measure('card')
	expect.soft(card.side, 'a card: even padding').toBe(card.top)
	const plain = await measure('plain')
	expect.soft([plain.top, plain.side], 'no size, no padding').toEqual([0, 0])
})

test('a box holding only an icon stays square, and the switch keeps its knob inside', async ({
	page,
}) => {
	await steadyRequests(page)
	await page.goto('/')
	const icon = await page.getByRole('button', { name: 'Log in' }).boundingBox()
	expect(icon).not.toBeNull()
	near(icon!.width, icon!.height, 'an icon button: square')

	const track = page
		.getByRole('navigation', { name: 'Main' })
		.getByRole('switch', { name: 'Dark mode' })
	const outer = (await track.boundingBox())!
	const knob = (await track.locator('.sf-thumb').boundingBox())!
	expect.soft(knob.y, 'the knob below its top').toBeGreaterThan(outer.y)
	expect
		.soft(knob.y + knob.height, 'the knob above its bottom')
		.toBeLessThan(outer.y + outer.height)
	expect.soft(knob.x, 'the knob in from its start').toBeGreaterThan(outer.x)
})
