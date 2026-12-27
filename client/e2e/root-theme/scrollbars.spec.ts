import { expect, test } from '../fixtures'
import { steadyRequests } from '../helpers'

// The root theme fades a scroll area's edge where more is hidden past it, with a mask on the scroll
// area; a mask fades the scrollbars too, so a scroll area that shows them (sl-scrollbars) has no
// fade on any side.

const CASES = `
	<div id="faded" class="sl-scroll-x sf-is-overflow-right" style="width: 10rem">
		<p style="width: 40rem">Wider than its scroll area</p>
	</div>
	<div id="scrollbars" class="sl-scroll-x sl-scrollbars sf-is-overflow-right" style="width: 10rem">
		<p style="width: 40rem">Wider than its scroll area</p>
	</div>
`

// A colour stop with no alpha, as each browser writes it.
const CLEAR = /\/\s*0\)|rgba\([^)]*,\s*0\)|transparent/

test('a scroll area that shows its scrollbars has no fade at its edges', async ({ page }) => {
	await steadyRequests(page)
	await page.goto('/')
	await page.evaluate((html) => {
		const cases = document.createElement('div')
		cases.className = 'sl-stack sl-align-x-start'
		cases.innerHTML = html
		document.body.prepend(cases)
	}, CASES)
	const mask = (id: string) =>
		page.locator(`#${id}`).evaluate((box) => getComputedStyle(box).maskImage)
	expect(await mask('faded'), 'a scroll area fades where more is hidden').toMatch(CLEAR)
	expect(await mask('scrollbars'), 'showing its scrollbars, it does not').not.toMatch(CLEAR)
})
