import { expect, test } from '../fixtures'
import { steadyRequests } from '../helpers'

// The root theme draws a drop-down list's arrow itself, as the browser's own goes with its look:
// it points down, where the list opens.
test("a drop-down list's arrow points down", async ({ page }) => {
	await steadyRequests(page)
	await page.goto('/')
	const list = page.getByRole('combobox', { name: 'Size' })
	await page.evaluate(() => {
		document.body.innerHTML =
			'<select class="sf sf-field" aria-label="Size" style="color: black; background-color: white"><option></option></select>'
	})
	const picture = (await list.screenshot({ animations: 'disabled' })).toString('base64')
	// How many dark dots each row of the arrow has, from its top: the room inside the edge at the end.
	const rows = await page.evaluate(async (picture) => {
		const image = new Image()
		image.src = `data:image/png;base64,${picture}`
		await image.decode()
		const { width, height } = image
		const canvas = new OffscreenCanvas(width, height).getContext('2d')!
		canvas.drawImage(image, 0, 0)
		return Array.from({ length: height - 12 }, (_, row) => {
			const { data } = canvas.getImageData(width - 22, row + 6, 16, 1)
			return Array.from({ length: 16 }, (_, x) => data[x * 4]!).filter((red) => red < 128)
				.length
		}).filter((dots) => dots > 0)
	}, picture)
	expect(rows.length, 'an arrow is drawn').toBeGreaterThan(2)
	expect(rows.at(0), 'wide at its top, a point at its foot').toBeGreaterThan(rows.at(-1)! + 3)
})
