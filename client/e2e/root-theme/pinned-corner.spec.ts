import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { pixelAt, steadyRequests } from '../helpers'

// The root theme gives a table's corner heading, pinned both ways, one shadow beside it and one
// across from it (below a heading row at the top, above one at the bottom) while content passes
// under on that side: as dark as the heading column's and the heading row's, never missing or
// doubled away from where they meet. Each of the four corners has its own rule, so each is checked.

const ROWS = 14
const COLUMNS = 10

function table(rowAt: 'top' | 'bottom', columnAt: 'left' | 'right') {
	const cell = (tag: 'th' | 'td', text: string, classes: string[], id = '') =>
		`<${tag} ${id && `id="${id}"`} class="sf ${classes.join(' ')}" style="white-space: nowrap">${text}</${tag}>`
	const row = (r: number) => {
		const heading = r === 0
		const cells = Array.from({ length: COLUMNS }, (_, c) =>
			heading
				? cell('th', `Column ${c + 1}`, [`sl-pin-${rowAt}`], `column-${c}`)
				: cell('td', `Cell ${r}.${c + 1}`, []),
		)
		const side = heading
			? cell('th', 'Corner', [`sl-pin-${rowAt}`, `sl-pin-${columnAt}`], 'corner')
			: cell('th', `Row ${r}`, [`sl-pin-${columnAt}`], `row-${r}`)
		return `<tr>${(columnAt === 'left' ? [side, ...cells] : [...cells, side]).join('')}</tr>`
	}
	const body = Array.from({ length: ROWS }, (_, r) => row(r + 1))
	const ordered = rowAt === 'top' ? [row(0), ...body] : [...body, row(0)]
	return `
		<div class="sf sf-depth-1" style="padding: 24px">
			<div id="area" class="sf sl-scroll-x sl-scroll-y" style="width: 24rem; height: 14rem">
				<table class="sf">${ordered.join('')}</table>
			</div>
		</div>
	`
}

// Scrolls the table, `across` and `beside` saying whether content passes under the heading row
// and the heading column, and sets the sides with content hidden past them, as the app does.
const scroll = (page: Page, across: boolean, beside: boolean, rowAt: string, columnAt: string) =>
	page.evaluate(
		({ across, beside, rowAt, columnAt }) => {
			const area = document.querySelector('#area')!
			const maxX = area.scrollWidth - area.clientWidth
			const maxY = area.scrollHeight - area.clientHeight
			// Past the corner's size, so the cells sliding under it cover it.
			const x = columnAt === 'left' ? (beside ? 300 : 0) : beside ? maxX - 300 : maxX
			const y = rowAt === 'top' ? (across ? 200 : 0) : across ? maxY - 200 : maxY
			area.scrollTo(x, y)
			area.classList.toggle('sf-is-overflow-left', area.scrollLeft > 0)
			area.classList.toggle('sf-is-overflow-right', area.scrollLeft < maxX - 1)
			area.classList.toggle('sf-is-overflow-top', area.scrollTop > 0)
			area.classList.toggle('sf-is-overflow-bottom', area.scrollTop < maxY - 1)
		},
		{ across, beside, rowAt, columnAt },
	)

// How light the page is just past the corner's edge, in a cell's side padding (no text): beside it
// and across from it, each at both ends, so a shadow cut short shows; and past
// the heading column's and the heading row's cells in the middle of the scroll area, where only
// their own strips fall. Lower is darker.
async function shadows(page: Page, rowAt: string, columnAt: string) {
	const corner = (await page.locator('#corner').boundingBox())!
	const [columnId, rowId] = await page.evaluate(() => {
		const area = document.querySelector('#area')!.getBoundingClientRect()
		const middle = (cells: NodeListOf<Element>, along: 'x' | 'y') =>
			[...cells].find((cell) => {
				const box = cell.getBoundingClientRect()
				const at = along === 'y' ? area.y + area.height / 2 : area.x + area.width / 2
				return along === 'y'
					? box.top <= at && at < box.bottom
					: box.left <= at && at < box.right
			})!.id
		return [
			middle(document.querySelectorAll('[id^="row-"]'), 'y'),
			middle(document.querySelectorAll('[id^="column-"]'), 'x'),
		]
	})
	const column = (await page.locator(`#${columnId}`).boundingBox())!
	const row = (await page.locator(`#${rowId}`).boundingBox())!
	const besideX = (b: typeof corner) => (columnAt === 'left' ? b.x + b.width + 1 : b.x - 2)
	const acrossY = (b: typeof corner) => (rowAt === 'top' ? b.y + b.height + 3 : b.y - 4)
	const red = async (x: number, y: number) => (await pixelAt(page, x, y))[0]
	const beside = []
	for (const y of [corner.y + 3, corner.y + corner.height - 4])
		beside.push(await red(besideX(corner), y))
	const across = []
	for (const x of [corner.x + 3, corner.x + corner.width - 4])
		across.push(await red(x, acrossY(corner)))
	return {
		beside,
		columnBeside: await red(besideX(column), column.y + 3),
		across,
		rowAcross: await red(row.x + 3, acrossY(row)),
	}
}

for (const rowAt of ['top', 'bottom'] as const)
	for (const columnAt of ['left', 'right'] as const)
		test(`a ${rowAt}-${columnAt} corner pinned both ways has one shadow beside it and one across`, async ({
			page,
		}) => {
			await steadyRequests(page)
			await page.goto('/')
			await page.evaluate(
				(html) => {
					document.body.innerHTML = html
				},
				table(rowAt, columnAt),
			)
			await page.evaluate(() => document.fonts.ready)
			const look = async (across: boolean, beside: boolean) => {
				await scroll(page, across, beside, rowAt, columnAt)
				return shadows(page, rowAt, columnAt)
			}

			const rest = await look(false, false)
			// Each point darker than at rest, and as dark as `like` if given; or each as at rest.
			const shaded = (points: number[], at: number[], what: string, like?: number) => {
				for (const [i, point] of points.entries()) {
					expect(point, `${what}, point ${i}`).toBeLessThan(at[i]! - 4)
					if (like !== undefined)
						expect(
							Math.abs(point - like),
							`${what}, point ${i}: as dark`,
						).toBeLessThanOrEqual(3)
				}
			}
			const plain = (points: number[], at: number[], what: string) => {
				for (const [i, point] of points.entries())
					expect(Math.abs(point - at[i]!), `${what}, point ${i}`).toBeLessThanOrEqual(3)
			}

			const both = await look(true, true)
			shaded(both.beside, rest.beside, 'beside the corner, as the column', both.columnBeside)
			shaded(both.across, rest.across, 'across from the corner, as the row', both.rowAcross)

			const acrossOnly = await look(true, false)
			shaded(acrossOnly.across, rest.across, 'under the row only: across')
			plain(acrossOnly.beside, rest.beside, 'under the row only: none beside')

			const besideOnly = await look(false, true)
			shaded(besideOnly.beside, rest.beside, 'under the column only: beside')
			plain(besideOnly.across, rest.across, 'under the column only: none across')
		})
