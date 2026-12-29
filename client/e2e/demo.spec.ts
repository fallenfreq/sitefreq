import { expect, test } from './fixtures'
import { openSeeded, setShellWidth, shellWidths } from './helpers'

// The demo page (/editor?seed=true) laid out as last accepted, under the seed's root theme: every
// element's box, display and container type, one line per element, named by its tag and indented
// by depth. A change fails with the lines that moved; when it's intended, accept it with
// `pnpm test:ui --update-snapshots`. This is the one check that depends on the root theme's
// numbers, so a seed change that moves things needs accepting too.

for (const widthName of ['wide', 'just below sm', 'just below xs'])
	test(`the demo page is laid out as accepted, ${widthName}`, async ({ page, browserName }) => {
		// A second accepted layout, which a Mac can't make, isn't worth that pixel: Chrome's is the same
		// on both, and a Mac checks WebKit's.
		test.skip(
			browserName === 'webkit' && process.platform === 'linux',
			'WebKit on Linux draws inline code a pixel lower',
		)
		await openSeeded(
			page,
			'true',
			'.tiptap.page-document li:has-text("HTML source (code view) toggle")',
			null,
		)
		await setShellWidth(page, shellWidths().find((w) => w.name === widthName)!.px)
		const lines = await page.evaluate(() => {
			for (const el of document.querySelectorAll('*'))
				if (el.scrollTop || el.scrollLeft) el.scrollTo(0, 0)
			const doc = document.querySelector('.tiptap.page-document')!
			const origin = doc.getBoundingClientRect()
			return [...doc.querySelectorAll('*')].map((el) => {
				const r = el.getBoundingClientRect()
				const style = getComputedStyle(el)
				// Not by class: a class that moves nothing isn't a change in layout.
				let depth = 0
				for (let up = el.parentElement; up && up !== doc; up = up.parentElement) depth++
				const name = '  '.repeat(depth) + el.tagName.toLowerCase()
				const at = [r.left - origin.left, r.top - origin.top, r.width, r.height].map(
					Math.round,
				)
				return `${name}  ${at.join(' ')}  ${style.display} ${style.containerType}`
			})
		})
		expect(lines.join('\n') + '\n').toMatchSnapshot(
			`demo-${widthName.replaceAll(' ', '-')}.txt`,
		)
	})
