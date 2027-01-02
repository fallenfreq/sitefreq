import { expect, test } from '../fixtures'
import { steadyRequests } from '../helpers'

// The root theme covers the gap beside a pinned element in its surface's colour while content
// passes under it, so content never shows in the gap; the content past the gap still shows.

const CASE = `
	<div id="area" class="sl-split sf-gap-xl sl-scroll-x sf-is-overflow-left" style="width: 20rem">
		<p id="pinned" class="sl-pin-left">Pinned</p>
		<div id="content" style="width: 60rem; height: 3rem; background: rgb(255, 0, 0)"></div>
	</div>
`

test('the gap beside a pinned element is covered while content passes under it', async ({
	page,
}) => {
	await steadyRequests(page)
	await page.goto('/')
	await page.evaluate((html) => {
		const holder = document.createElement('div')
		holder.innerHTML = html
		document.body.prepend(holder)
		document.querySelector('#area')!.scrollLeft = 200
	}, CASE)
	const pinned = await page.locator('#pinned').boundingBox()
	const gap = parseFloat(
		await page.locator('#area').evaluate((a) => getComputedStyle(a).columnGap),
	)
	// One pixel row: in the middle of the gap, and past it where the content is.
	const y = pinned!.y + pinned!.height / 2
	const shot = await page.screenshot({
		clip: { x: pinned!.x + pinned!.width, y, width: gap + 20, height: 1 },
		scale: 'css',
	})
	const [inGap, pastGap] = await page.evaluate(
		async ({ png, at }) => {
			const img = new Image()
			img.src = `data:image/png;base64,${png}`
			await img.decode()
			const canvas = document.createElement('canvas')
			canvas.width = img.width
			canvas.height = img.height
			const drawn = canvas.getContext('2d')!
			drawn.drawImage(img, 0, 0)
			const pixel = (x: number) => [...drawn.getImageData(x, 0, 1, 1).data.slice(0, 3)]
			return [pixel(at.inGap), pixel(at.pastGap)]
		},
		{
			png: shot.toString('base64'),
			at: { inGap: Math.round(gap / 2), pastGap: Math.round(gap + 16) },
		},
	)
	const isContent = ([r, g, b]: number[]) => r! > 200 && g! < 80 && b! < 80
	expect(isContent(inGap!), 'no content in the gap').toBe(false)
	expect(isContent(pastGap!), 'the content past the gap shows').toBe(true)
})
