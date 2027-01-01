import type { Locator, Page, Route } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'
import {
	fakeReplies,
	finishFades,
	Refusal,
	steadyRequests,
	useTheme,
	type Json,
	type Reply,
} from './helpers'

// The themes page and the bar of unpublished changes (T-232). No check here can sign in, so the calls
// are faked by a small server that keeps which themes are on; the real one's side is the API's tests
// (api/test/themesPage.test.mjs). The themes are the ones the checks' stylesheet is built from: Root,
// Dark and a test theme, both built on Root. A page's look is told by what each theme's tokens come to.

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }

function file(variable: string): string {
	const path = process.env[variable]
	if (!path) throw new Error(`No ${variable}: globalSetup.ts sets it`)
	return readFileSync(path, 'utf8')
}
interface Release {
	id: string
	themeId: string
	version: string
	name: string
	note: string | null
	sitefreqRange: string
	parentVersions: string | null
}
interface Modes {
	light?: string | undefined
	dark?: string | undefined
}
interface Design {
	releaseIds: string[]
	modes: Modes
	themeRows: {
		themeRows: { id: string; author: string | null; parentThemeId: string | null }[]
		releaseRows: Release[]
		partRows: { releaseId: string }[]
		ruleRows: { id: string; releaseId: string }[]
		classRows: { ruleId: string }[]
		settingRows: { id: string; releaseId: string }[]
		madeRows: { ruleId: string }[]
		parentMadeRows: { ruleId: string }[]
		partReads: { settingId: string }[]
		parentPartReads: { settingId: string }[]
		tokenReads: { settingId: string }[]
		specPartReads: { settingId: string }[]
	}
	collapseThresholds: Json
}
const design: Design = JSON.parse(file('SF_TEST_DESIGN')).input
const asJson = (value: unknown): Json => JSON.parse(JSON.stringify(value))

// One release's rows, as the server reads them.
function rowsOf(id: string): Json {
	const { themeRows: all } = design
	const release = all.releaseRows.filter((row) => row.id === id)
	const rules = all.ruleRows.filter((row) => row.releaseId === id)
	const settings = all.settingRows.filter((row) => row.releaseId === id)
	const ruleIds = new Set(rules.map((row) => row.id))
	const settingIds = new Set(settings.map((row) => row.id))
	const ofRules = <Row extends { ruleId: string }>(rows: Row[]) =>
		rows.filter((row) => ruleIds.has(row.ruleId))
	const ofSettings = <Row extends { settingId: string }>(rows: Row[]) =>
		rows.filter((row) => settingIds.has(row.settingId))
	return asJson({
		themeRows: all.themeRows.filter((row) => row.id === release[0]?.themeId),
		releaseRows: release,
		partRows: all.partRows.filter((row) => row.releaseId === id),
		ruleRows: rules,
		classRows: ofRules(all.classRows),
		settingRows: settings,
		madeRows: ofRules(all.madeRows),
		parentMadeRows: ofRules(all.parentMadeRows),
		partReads: ofSettings(all.partReads),
		parentPartReads: ofSettings(all.parentPartReads),
		tokenReads: ofSettings(all.tokenReads),
		specPartReads: ofSettings(all.specPartReads),
	})
}
const sentIds = (input: Json): string[] =>
	typeof input === 'object' && input !== null && 'releaseIds' in input
		? JSON.parse(JSON.stringify(input['releaseIds']))
		: []

// One that isn't picked is sent as null, which the real server reads as left out.
const sentModes = (input: Json): Modes =>
	JSON.parse(JSON.stringify(field(input, 'modes')), (_, value) => value ?? undefined)

const field = (input: Json, name: string): Json | undefined =>
	typeof input === 'object' && input !== null && !Array.isArray(input) ? input[name] : undefined

const idOf = (name: string) =>
	design.themeRows.releaseRows.find((release) => release.name === name)?.themeId
const classOf = (name: string) => `theme-${name.toLowerCase()}`

// The site's server: which releases are on, the stylesheet visitors get, and what was sent.
async function site(
	page: Page,
	more: Record<string, Reply> = {},
	// The versions Root and Dark are at when they're from before an update: the ones the checks are
	// built from are then what this Sitefreq brings.
	older?: Record<string, string>,
) {
	const releases = design.releaseIds.flatMap((id) =>
		design.themeRows.releaseRows
			.filter((row) => row.id === id)
			.map((row) => ({
				...row,
				version: older?.[row.name] ?? row.version,
				parentVersions: older && row.parentVersions ? '^2.0.0' : row.parentVersions,
			})),
	)
	// The rows of each release installed since.
	const installed = new Map<string, Json>()
	// The themes themselves, whose author and parent no release changes.
	const themes = [...design.themeRows.themeRows]
	const at = {
		version: 7,
		on: [...design.releaseIds],
		/** The light and the dark theme, by ID. */
		modes: design.modes,
		css: file('SF_TEST_STYLESHEET'),
		published: [] as Json[],
		/** What the stored stylesheet's build warned about. */
		warnings: { list: [] as Json[], more: 0 },
		/** Every design save, in order: what it was, and the version it was made from. */
		saves: [] as string[],
		/** How the stylesheet is answered from now on. */
		stylesheet: 'at once' as 'at once' | 'slowly' | 'not at all',
		/** A theme here works only with the Root this Sitefreq brings. */
		needsNewRoot: (name: string) => {
			const row = releases.find((release) => release.name === name)
			const built = design.themeRows.releaseRows.find((release) => release.name === name)
			if (row && built) row.parentVersions = built.parentVersions
		},
		/** Another version of a theme here, off, by its name. */
		alsoInstalled: (name: string, version: string) => {
			const row = releases.find((release) => release.name === name)
			if (row) releases.push({ ...row, id: crypto.randomUUID(), version })
		},
		/** Has pages drawn in these, by name, as another admin's publish would leave it. */
		drawnIn: (modes: { light: string; dark?: string }) => {
			at.modes = { light: idOf(modes.light), dark: modes.dark && idOf(modes.dark) }
			if (modes.light === 'Root') delete at.modes.light
			const classes = { light: classOf(modes.light), dark: modes.dark && classOf(modes.dark) }
			at.css = at.css.replace(
				/--sitefreq-light-theme: .*(?= \}$)/m,
				[
					`--sitefreq-light-theme: ${classes.light};`,
					...(classes.dark ? [`--sitefreq-dark-theme: ${classes.dark};`] : []),
				].join(' '),
			)
			at.version++
		},
		/** Turns themes on as another admin would, by name, with a stylesheet marked as theirs. */
		changeElsewhere: (names: string[]) => {
			at.on = releases.filter(({ name }) => names.includes(name)).map(({ id }) => id)
			if (!names.includes('Dark')) at.modes = {}
			at.css = `${file('SF_TEST_STYLESHEET')}\n@scope (.${ELSEWHERE}) { p { color: red; } }`
			at.version++
		},
	}
	await steadyRequests(page)
	await page.route('**/styles/sf-system*', async (route) => {
		if (at.stylesheet === 'not at all') return route.abort()
		if (at.stylesheet === 'slowly') await new Promise((done) => setTimeout(done, 800))
		return route.fulfill({
			contentType: 'text/css',
			headers: { 'cache-control': 'no-store' },
			body: at.css,
		})
	})
	await fakeReplies(page, {
		'session.get': admin,
		'siteDesign.themes': () =>
			asJson({
				version: at.version,
				enabled: at.on.map((id) => {
					const { themeId, version } = releases.find((row) => row.id === id) ?? {}
					return { themeId, version }
				}),
				releases: releases.map((row) => {
					const theme = themes.find(({ id }) => id === row.themeId)
					return {
						...row,
						author: theme?.author,
						parentThemeId: theme?.parentThemeId,
					}
				}),
				modes: at.modes,
				collapseThresholds: design.collapseThresholds,
				warnings: at.warnings,
			}),
		// Those the site can be drawn in: every one here is Root or built on it.
		'themes.listPickable': () =>
			at.on.flatMap((id) => {
				const name = releases.find((row) => row.id === id)?.name
				return name === undefined ? [] : [{ class: classOf(name), name }]
			}),
		'siteDesign.releaseRows': (_, input) => {
			const [id = ''] = sentIds(input)
			return installed.get(id) ?? rowsOf(id)
		},
		'siteDesign.installState': (_, input) => {
			const themeId = field(input, 'themeId')
			const theme = themes.find(({ id }) => id === themeId)
			return asJson({
				version: at.version,
				...(theme && {
					theme: {
						...theme,
						releases: releases.filter((row) => row.themeId === themeId),
					},
				}),
			})
		},
		'siteDesign.installTheme': (_, input) => {
			const sent: { rows: Pick<Design['themeRows'], 'themeRows' | 'releaseRows'> } =
				JSON.parse(JSON.stringify(input))
			const [release] = sent.rows.releaseRows
			const [theme] = sent.rows.themeRows
			if (!release || !theme) throw new Error('An install sends a release')
			releases.push({ ...release, themeId: theme.id })
			if (!themes.some(({ id }) => id === theme.id)) themes.push(theme)
			installed.set(release.id, field(input, 'rows') ?? null)
			at.saves.push(`install ${release.name} from ${String(field(input, 'madeFromVersion'))}`)
			at.version++
			return null
		},
		'siteDesign.deleteRelease': (_, input) => {
			const at_ = releases.findIndex(({ id }) => id === field(input, 'releaseId'))
			const [gone] = releases.splice(at_, 1)
			at.saves.push(
				`delete ${gone?.name ?? 'nothing'} ${gone?.version ?? ''} from ${String(field(input, 'madeFromVersion'))}`,
			)
			at.version++
			return null
		},
		'siteDesign.publishThemes': (_, input) => {
			at.saves.push(`publish from ${String(field(input, 'madeFromVersion'))}`)
			at.published.push(input)
			at.on = sentIds(input)
			at.modes = sentModes(input)
			at.version++
			at.css = String(field(input, 'css'))
			return null
		},
		...more,
	})
	return at
}

const bar = (page: Page) => page.getByRole('region', { name: 'Unpublished changes' })
const themeSwitch = (page: Page, name: string) =>
	page.getByRole('main').getByRole('switch', { name, exact: true })
const publish = (page: Page) => bar(page).getByRole('button', { name: 'Publish' })
const discard = (page: Page) => bar(page).getByRole('button', { name: 'Discard' })
// Presses one of the bar's buttons once the bar has slid in, as a person does: Playwright takes it as
// still before its slide begins, then presses where the button was.
const pressOnBar = async (page: Page, button: Locator) => {
	await expect(button).toBeVisible()
	await finishFades(page)
	await button.click()
}
// Presses Publish with something happening elsewhere just then, between the button going down and up:
// any sooner, and the page may find it out by itself, as its parts read the themes when they show.
const publishAs = async (page: Page, meanwhile: () => void) => {
	await expect(publish(page)).toBeEnabled()
	await finishFades(page)
	await publish(page).hover()
	await page.mouse.down()
	meanwhile()
	await page.mouse.up()
}
const names = (page: Page, list: string) =>
	page.getByRole('region', { name: list, exact: true }).getByRole('heading', { level: 3 })
// Whether the page is drawn with a theme: its class's own area, in the stylesheets that apply.
const drawnWith = (page: Page, themeClass: string) =>
	page.evaluate(
		(name) =>
			[...document.styleSheets].some((sheet) => {
				if (!matchMedia(sheet.media.mediaText || 'all').matches) return false
				if (sheet.href && new URL(sheet.href).origin !== location.origin) return false
				const holds = (rules: CSSRuleList): boolean =>
					[...rules].some((rule) => {
						if (rule instanceof CSSScopeRule && rule.start?.includes(`.${name}`))
							return true
						return rule instanceof CSSGroupingRule && holds(rule.cssRules)
					})
				return holds(sheet.cssRules)
			}),
		themeClass,
	)
const DARK = 'theme-dark'
const OLDER = { Root: '2.0.0', Dark: '1.0.0' }
// A class only a stylesheet published by another admin has.
const ELSEWHERE = 'theme-elsewhere'

test('the themes are listed on, in order, and off, and only what can be done is offered', async ({
	page,
	themeClass,
}) => {
	await site(page)
	await page.goto('/admin/themes')
	await useTheme(page, themeClass)
	await expect(names(page, 'On')).toHaveText(['Root', 'Dark', 'Test'])
	await expect(page.getByRole('article', { name: 'Root' }).getByText('Main theme')).toBeVisible()
	// Both others are built on Root: with it off there'd be none.
	await expect(themeSwitch(page, 'Root')).toBeDisabled()
	await expect(themeSwitch(page, 'Root')).toHaveAccessibleDescription(
		"Can't be turned off. A site needs at least one theme on.",
	)
	await expect(bar(page)).toHaveCount(0)

	await themeSwitch(page, 'Dark').click()
	await expect(names(page, 'On')).toHaveText(['Root', 'Test'])
	await expect(names(page, 'Off')).toHaveText(['Dark'])
	await expect(themeSwitch(page, 'Dark')).toBeEnabled()
	await expect(bar(page)).toContainText('Dark off')
})

test('a change shows at once to the admin alone, on other pages and after a reload, until published', async ({
	page,
}) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	expect(await drawnWith(page, DARK)).toBe(true)
	const visitors = at.css
	await themeSwitch(page, 'Dark').click()
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
	expect(at.css).toBe(visitors)

	await page.goto('/glossary')
	await expect(bar(page)).toContainText('Dark off')
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)

	await pressOnBar(page, publish(page))
	await expect(page.getByText('Published. Visitors see it')).toBeVisible()
	await expect(bar(page)).toHaveCount(0)
	expect(await drawnWith(page, DARK)).toBe(false)
	expect(at.css).not.toContain(`@scope (.${DARK})`)
	const [root, , test] = design.releaseIds
	expect(at.published).toEqual([
		expect.objectContaining({ releaseIds: [root, test], madeFromVersion: 7, css: at.css }),
	])
})

test('the theme states page shows each state in the changes too', async ({ page }) => {
	// The page measures contrast as the changes are drawn, which on a slow machine takes a while.
	test.slow()
	await site(page)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await expect(publish(page)).toBeEnabled()
	await page.goto('/admin/themes/states')
	const button = (state: string) =>
		page.locator(`[data-cell="sf-button:${state}"]`).getByRole('link')
	const fill = (state: string) =>
		button(state).evaluate((element) => getComputedStyle(element).backgroundColor)
	// Drawn with the changes, then with what visitors have again.
	for (const themes of ['theirs', 'stored']) {
		if (themes === 'stored') await pressOnBar(page, discard(page))
		await expect
			.poll(() => drawnWith(page, DARK), { timeout: 60_000 })
			.toBe(themes === 'stored')
		await page.mouse.move(0, 0)
		await finishFades(page)
		const hovered = await fill('sf-on-hover')
		await button('rest').hover()
		await finishFades(page)
		expect(await fill('rest'), themes).toBe(hovered)
		await page.mouse.move(0, 0)
		await finishFades(page)
		expect(await fill('rest'), themes).not.toBe(hovered)
	}
})

test('discarding puts back what visitors have', async ({ page }) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
	// Nobody has published since, so it's drawn at once with what the page already has.
	at.stylesheet = 'slowly'
	await pressOnBar(page, discard(page))
	await expect(bar(page)).toHaveCount(0)
	expect(await drawnWith(page, DARK)).toBe(true)
	await expect(themeSwitch(page, 'Dark')).toBeChecked()
	expect(at.published).toEqual([])
	await page.reload()
	await expect(themeSwitch(page, 'Dark')).toBeChecked()
	await expect(bar(page)).toHaveCount(0)
})

test('the order changes from the menu, and quick changes end on the last', async ({ page }) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	const moveTestUp = async () => {
		await page.getByRole('button', { name: 'Actions for Test' }).click()
		await page.getByRole('button', { name: 'Move up' }).locator('visible=true').click()
	}
	await moveTestUp()
	await expect(names(page, 'On')).toHaveText(['Root', 'Test', 'Dark'])
	await expect(bar(page)).toContainText('A new order')
	await themeSwitch(page, 'Test').click()
	await themeSwitch(page, 'Dark').click()
	await themeSwitch(page, 'Test').click()
	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)
	const [root, , test] = design.releaseIds
	expect(at.on).toEqual([root, test])
	expect(at.css).toContain('@scope (.theme-test)')
	expect(at.css).not.toContain(`@scope (.${DARK})`)
})

test('the editor is drawn with what visitors have, and the changes are there after it', async ({
	page,
}) => {
	await site(page)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
	await page.goto('/editor')
	await expect(page.locator('.tiptap.page-document[contenteditable="true"]')).toBeVisible()
	await expect(bar(page)).toHaveCount(0)
	expect(await drawnWith(page, DARK)).toBe(true)
	await page.goto('/admin/themes')
	await expect(bar(page)).toContainText('Dark off')
})

test('themes changed somewhere else since are said, not published over', async ({ page }) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	// Found out as it's pressed.
	await publishAs(page, () => at.changeElsewhere(['Root', 'Dark']))
	await expect(bar(page).getByRole('status')).toContainText('changed somewhere else')
	await expect(publish(page)).toBeDisabled()
	expect(at.published).toEqual([])
	at.stylesheet = 'slowly'
	await pressOnBar(page, discard(page))
	// Until it's over, nothing pressed can bring the changes back.
	await expect(themeSwitch(page, 'Root')).toBeDisabled()
	await expect(themeSwitch(page, 'Test')).toBeDisabled()
	await expect(bar(page)).toHaveCount(0)
	expect(await drawnWith(page, ELSEWHERE), "drawn with the other admin's look").toBe(true)
	await expect(names(page, 'On')).toHaveText(['Root', 'Dark'])
})

test('a publish refused says why and can be tried again; one whose answer was lost is known to be done', async ({
	page,
}) => {
	let refuse = true
	const at = await site(page, {
		'siteDesign.publishThemes': () => {
			if (refuse) return new Refusal('CONFLICT', 'The design was saved somewhere else')
			return null
		},
	})
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await pressOnBar(page, publish(page))
	await expect(page.getByRole('alert')).toContainText('The design was saved somewhere else')
	await expect(publish(page)).toBeEnabled()
	refuse = false

	// Stored, and the connection dropped before the answer.
	await page.route('**/trpc/siteDesign.publishThemes*', (route) => {
		at.changeElsewhere(['Root', 'Test'])
		return route.abort()
	})
	await pressOnBar(page, publish(page))
	await expect(
		page.getByRole('alert').filter({ hasText: "Couldn't get an answer" }),
	).toBeVisible()
	at.stylesheet = 'slowly'
	await pressOnBar(page, publish(page))
	await expect(page.getByText('Published. Visitors see it')).toBeVisible()
	await expect(bar(page)).toHaveCount(0)
	expect(await drawnWith(page, ELSEWHERE), 'drawn with what was published').toBe(true)
	await expect(names(page, 'On')).toHaveText(['Root', 'Test'])
})

test("changes that can't be built say why, and the page stays as it was drawn", async ({
	page,
}) => {
	const [root] = design.releaseIds
	const broken: Reply = (_, input) => {
		const [id = ''] = sentIds(input)
		const text = JSON.stringify(rowsOf(id))
		return JSON.parse(
			id === root
				? text.replace('"activationClass":"theme-root"', '"activationClass":null')
				: text,
		)
	}
	// Root's class can't be read, which stops any build. An older Root: this Sitefreq's own is built
	// from its file, not from what's stored.
	await site(page, { 'siteDesign.releaseRows': broken }, OLDER)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await expect(bar(page).getByRole('status')).toContainText('The main theme, Root, has no class')
	await expect(publish(page)).toBeDisabled()
	expect(await drawnWith(page, DARK)).toBe(true)
})

test('a rebuild after an update leaves an admin looking at their changes', async ({ page }) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
	const stamp = await (await page.request.get('/sitefreq-stamp.txt')).text()
	let rebuilt = false
	await fakeReplies(page, {
		'siteDesign.rebuildInput': {
			state: 'due',
			version: 7,
			buildStamp: stamp,
			input: asJson(design),
		},
		'siteDesign.storeStylesheet': () => {
			rebuilt = true
			at.version++
			return null
		},
	})
	// The faked calls behind still answer the rest.
	await page.reload()
	await expect.poll(() => rebuilt).toBe(true)
	await expect(bar(page)).toContainText('Dark off')
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)
	expect(at.published).toEqual([expect.objectContaining({ madeFromVersion: 8 })])
})

test('the bar sits at the bottom of the screen, below the footer at the end, with toasts above it', async ({
	page,
	themeClass,
}) => {
	await site(page, {
		'siteDesign.rebuildInput': {
			state: 'built',
			warnings: {
				list: [
					{
						themeId: 'x',
						theme: 'Test',
						outcome: 'kept',
						severity: 'warning',
						cause: 'A cause',
						pieces: ['a piece'],
						more: 0,
					},
				],
				more: 0,
			},
		},
	})
	for (const width of [1440, 390]) {
		await page.setViewportSize({ width, height: 700 })
		if (width === 1440) {
			await page.goto('/admin/themes')
			await themeSwitch(page, 'Dark').click()
		}
		await page.goto('/glossary')
		await useTheme(page, themeClass)
		await expect(bar(page)).toBeInViewport({ ratio: 1 })
		const at = async (locator = bar(page)) => {
			const box = await locator.boundingBox()
			if (!box) throw new Error('Not shown')
			return box
		}
		const shown = await at()
		expect(Math.round(shown.y + shown.height)).toBe(700)
		expect(Math.round(shown.width)).toBe(width)
		const toast = page.getByText("The site's themes have warnings")
		await expect(toast).toBeVisible()
		const message = await at(toast)
		expect(message.y + message.height).toBeLessThanOrEqual(shown.y)

		await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
		const footer = await at(page.getByRole('contentinfo'))
		expect(footer.y + footer.height).toBeLessThanOrEqual((await at()).y + 1)
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
			),
		).toBe(true)
	}

	// Gone, it leaves no room behind: the page ends as it does where there never was a bar.
	const belowFooter = async () => {
		await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
		const footer = await page.getByRole('contentinfo').boundingBox()
		if (!footer) throw new Error('No footer')
		return page.evaluate(
			(bottom) => document.documentElement.scrollHeight - scrollY - bottom,
			footer.y + footer.height,
		)
	}
	await pressOnBar(page, discard(page))
	await expect(bar(page)).toHaveCount(0)
	const afterBar = await belowFooter()
	await page.reload()
	await expect(page.getByRole('contentinfo')).toBeVisible()
	expect(Math.abs(afterBar - (await belowFooter()))).toBeLessThan(1)
})

test('a visitor and a signed-in non-admin get no bar and download none of it', async ({ page }) => {
	const loaded: string[] = []
	// Chunks take their names from what's in them, which can change: the themes' own files are told by
	// Root's note, which only they hold.
	const note = design.themeRows.releaseRows.find(({ name }) => name === 'Root')?.note
	if (!note) throw new Error("Root's file has no note")
	page.on('response', async (response) => {
		const url = response.url()
		if (!url.endsWith('.js')) return
		const isTheirs = /ThemeDraftBar|stylesheetBuilder|platformInstall|ThemesView/.test(url)
		if (isTheirs || (await response.text()).includes(note.slice(0, 40))) loaded.push(url)
	})
	await page.addInitScript(() =>
		sessionStorage.setItem(
			'themeDraft',
			JSON.stringify({
				madeFrom: { list: [{ themeId: 'a', version: '1.0.0' }], modes: {} },
				wanted: { list: [{ themeId: 'b', version: '1.0.0' }], modes: {} },
			}),
		),
	)
	await steadyRequests(page)
	for (const session of [null, { ...admin, roles: [] }]) {
		await page.unrouteAll({ behavior: 'wait' })
		await steadyRequests(page)
		await fakeReplies(page, { 'session.get': session })
		await page.goto('/')
		await page.waitForLoadState('networkidle')
		await expect(bar(page)).toHaveCount(0)
	}
	expect(loaded).toEqual([])
})

test('nothing can be changed or published again while a publish runs, and its look stays after it', async ({
	page,
}) => {
	let held = true
	const at = await site(page)
	await page.route('**/trpc/siteDesign.publishThemes*', async (route) => {
		await expect.poll(() => held).toBe(false)
		return route.fallback()
	})
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
	await pressOnBar(page, publish(page))
	await expect(themeSwitch(page, 'Test')).toBeDisabled()
	await expect(page.getByRole('button', { name: 'Actions for Test' })).toHaveCount(0)
	await expect(discard(page)).toBeDisabled()
	await publish(page).click({ force: true })
	at.stylesheet = 'slowly'
	held = false
	// Locked until the new look is in place, not just until it's stored.
	await expect(page.getByText('Published. Visitors see it')).toBeVisible()
	expect(await themeSwitch(page, 'Test').isDisabled()).toBe(true)
	// The old look at no moment on the way.
	await expect
		.poll(async () => {
			expect(await drawnWith(page, DARK)).toBe(false)
			return bar(page).count()
		})
		.toBe(0)
	expect(await drawnWith(page, DARK)).toBe(false)
	expect(at.published).toHaveLength(1)
	await expect(themeSwitch(page, 'Test')).toBeEnabled()
})

test("a look that's published but can't be loaded says so", async ({ page }) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await expect(publish(page)).toBeEnabled()
	at.stylesheet = 'not at all'
	await pressOnBar(page, publish(page))
	await expect(page.getByText('Published. Visitors see it')).toBeVisible()
	await expect(page.getByRole('alert')).toContainText("The site's new look couldn't be loaded")
	await expect(bar(page)).toHaveCount(0)
	await expect(names(page, 'On')).toHaveText(['Root', 'Test'])
})

test('going to the editor and back by the site itself draws each as it should be', async ({
	page,
}) => {
	await site(page, { 'adminPages.list': [], 'adminTags.list': [], listTagAssignments: [] })
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await page.goto('/admin/pages')
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
	await page.getByRole('button', { name: 'New page' }).click()
	await expect(page.locator('.tiptap.page-document[contenteditable="true"]')).toBeVisible()
	await expect(bar(page)).toHaveCount(0)
	expect(await drawnWith(page, DARK)).toBe(true)
	await page.goBack()
	await expect(bar(page)).toContainText('Dark off')
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
})

test('focus stays with the theme changed, and the change is read out', async ({ page }) => {
	await site(page)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').focus()
	await page.keyboard.press('Space')
	await expect(names(page, 'Off')).toHaveText(['Dark'])
	await expect(themeSwitch(page, 'Dark')).toBeFocused()
	await expect(page.locator('.announcer').getByText('Dark off')).toHaveCount(1)
	await page.keyboard.press('Space')
	await expect(themeSwitch(page, 'Dark')).toBeFocused()
	await expect(names(page, 'On')).toHaveText(['Root', 'Test', 'Dark'])
	const actions = page.getByRole('button', { name: 'Actions for Dark' })
	await actions.focus()
	await page.keyboard.press('Enter')
	await page.getByRole('button', { name: 'Move up' }).locator('visible=true').press('Enter')
	await expect(names(page, 'On')).toHaveText(['Root', 'Dark', 'Test'])
	await expect(page.getByRole('button', { name: 'Actions for Dark' })).toBeFocused()
	// The order it had, so there's nothing left to publish.
	await expect(bar(page)).toHaveCount(0)
})

test('a browser that blocks storage shows every page, and changes can still be made', async ({
	page,
}) => {
	await page.addInitScript(() =>
		Object.defineProperty(window, 'sessionStorage', {
			get() {
				throw new DOMException('Blocked', 'SecurityError')
			},
		}),
	)
	const at = await site(page)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)
	expect(at.published).toHaveLength(1)
})

test('a publish finishes, look included, for an admin who has gone to the editor', async ({
	page,
}) => {
	let held = true
	await site(page, { 'adminPages.list': [], 'adminTags.list': [], listTagAssignments: [] })
	await page.route('**/trpc/siteDesign.publishThemes*', async (route) => {
		await expect.poll(() => held).toBe(false)
		return route.fallback()
	})
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await page.goto('/admin/pages')
	await pressOnBar(page, publish(page))
	await page.getByRole('button', { name: 'New page' }).click()
	await expect(page.locator('.tiptap.page-document[contenteditable="true"]')).toBeVisible()
	expect(await drawnWith(page, DARK)).toBe(true)
	held = false
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
	await page.goBack()
	await expect(page.getByRole('button', { name: 'New page' })).toBeVisible()
	await expect(bar(page)).toHaveCount(0)
})

test('published offline, it says so at once and can be tried again', async ({ page, context }) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
	await page.waitForLoadState('networkidle')
	// The page's own calls are answered here, so going offline is told to the page and they fail.
	const lost = (route: Route) => route.abort()
	await page.route('**/trpc/**', lost)
	await context.setOffline(true)
	// Coming back to the tab starts a read of its own, which waits for the connection.
	await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
	await pressOnBar(page, publish(page))
	await expect(
		page.getByRole('alert').filter({ hasText: "Couldn't get an answer" }),
	).toBeVisible()
	await expect(publish(page)).toBeEnabled()
	expect(at.published).toEqual([])
	await context.setOffline(false)
	await page.unroute('**/trpc/**', lost)
	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)
	expect(at.published).toHaveLength(1)
})

test('once published, a connection lost before anything else is read changes nothing said', async ({
	page,
}) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Dark').click()
	await expect.poll(() => drawnWith(page, DARK)).toBe(false)
	await page.route('**/trpc/siteDesign.themes*', (route) =>
		at.published.length > 0 ? route.abort() : route.fallback(),
	)
	await pressOnBar(page, publish(page))
	await expect(page.getByText('Published. Visitors see it')).toBeVisible()
	await expect(bar(page)).toHaveCount(0)
	await expect(names(page, 'On')).toHaveText(['Root', 'Test'])
	expect(await drawnWith(page, DARK)).toBe(false)
})

const card = (page: Page, name: string) => page.getByRole('article', { name, exact: true })

test('an update turns on what Sitefreq brings, with the themes built on it, and can be gone back from', async ({
	page,
}) => {
	const at = await site(page, {}, OLDER)
	await page.goto('/admin/themes')
	await expect(card(page, 'Root')).toContainText('is ready. With it: Dark updated to')
	await expect(card(page, 'Dark')).toContainText("comes with Root's update.")
	await card(page, 'Root').getByRole('button', { name: 'Update Root to' }).click()
	await expect(card(page, 'Root').getByText('Versions')).toBeFocused()
	await expect(bar(page)).toContainText(/Root updated to .*, Dark updated to /)
	await expect(card(page, 'Root')).not.toContainText('is ready')
	expect(at.saves, 'nothing is stored before Publish').toEqual([])

	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)
	expect(at.saves).toEqual(['install Root from 7', 'install Dark from 8', 'publish from 9'])

	// Back to the one before, Dark with it.
	await card(page, 'Root').getByText('Versions').click()
	await expect(card(page, 'Root')).toContainText('Visitors have this one')
	await expect(card(page, 'Root')).toContainText('With it: Dark back to 1.0.0')
	await card(page, 'Root').getByRole('button', { name: 'Go back to Root 2.0.0' }).click()
	await expect(bar(page)).toContainText('Root back to 2.0.0, Dark back to 1.0.0')
	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)
	expect(at.on).toEqual(design.releaseIds)
	expect(at.saves.slice(3), 'nothing is installed twice').toEqual(['publish from 10'])
})

test('an update refused halfway says so, and the next press finishes it', async ({ page }) => {
	let refuse = true
	const at = await site(page, {}, OLDER)
	await page.route('**/trpc/siteDesign.publishThemes*', (route) => {
		if (!refuse) return route.fallback()
		refuse = false
		return route.fulfill({
			status: 409,
			json: [new Refusal('CONFLICT', 'The design was saved somewhere else').answer],
		})
	})
	await page.goto('/admin/themes')
	await card(page, 'Root').getByRole('button', { name: 'Update Root to' }).click()
	await pressOnBar(page, publish(page))
	await expect(page.getByRole('alert')).toContainText('The design was saved somewhere else')
	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)
	expect(at.saves).toEqual(['install Root from 7', 'install Dark from 8', 'publish from 9'])
})

test('a version nothing uses is deleted once confirmed, and one in use or brought by Sitefreq is not offered', async ({
	page,
}) => {
	const at = await site(page, {}, OLDER)
	await page.goto('/admin/themes')
	const versions = card(page, 'Root').getByText('Versions')
	await versions.click()
	const remove = card(page, 'Root').getByRole('button', { name: 'Delete Root 2.0.0' })
	await expect(card(page, 'Root')).toContainText('2.0.0 Visitors have this one')
	await expect(card(page, 'Root').getByRole('button', { name: /^Delete/ })).toHaveCount(0)

	// Off in the admin's changes, but visitors still have it.
	await card(page, 'Root').getByRole('button', { name: 'Update Root to' }).click()
	await expect(remove).toHaveCount(0)
	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)

	await remove.click()
	await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
	await expect(remove).toBeVisible()
	await remove.click()
	await expect(page.getByRole('dialog')).toContainText('Delete Root 2.0.0?')
	let held = true
	await page.route('**/trpc/siteDesign.deleteRelease*', async (route) => {
		await expect.poll(() => held).toBe(false)
		return route.fallback()
	})
	await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
	// Nothing else is changed while it runs: a second save would be from an old version, and refused.
	await expect(remove).toBeDisabled()
	await expect(themeSwitch(page, 'Dark')).toBeDisabled()
	held = false
	await expect(remove).toHaveCount(0)
	await expect(card(page, 'Root')).toBeFocused()
	expect(at.saves.at(-1)).toBe('delete Root 2.0.0 from 10')
	// Only the one there is, which Sitefreq brings: no list of versions.
	await expect(versions).toHaveCount(0)
})

test('going back says beforehand which themes it would turn off', async ({ page }) => {
	const at = await site(page)
	// Before the ones Dark and Test work with.
	at.alsoInstalled('Root', '2.0.0')
	await page.goto('/admin/themes')
	await card(page, 'Root').getByText('Versions').click()
	await expect(card(page, 'Root')).toContainText('With it: Dark off, Test off')
	await card(page, 'Root').getByRole('button', { name: 'Go back to Root 2.0.0' }).click()
	await expect(names(page, 'On')).toHaveText(['Root'])
	await expect(names(page, 'Off')).toHaveText(['Dark', 'Test'])
	await expect(bar(page)).toContainText('Root back to 2.0.0, Dark off, Test off')
})

test("a theme's last version takes it along, and focus stays on the page", async ({ page }) => {
	const at = await site(page)
	at.changeElsewhere(['Root', 'Dark'])
	await page.goto('/admin/themes')
	await card(page, 'Test').getByText('Versions').click()
	await card(page, 'Test').getByRole('button', { name: 'Delete Test' }).click()
	await expect(page.getByRole('dialog')).toContainText("It's the only version, so the theme goes")
	await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
	await expect(card(page, 'Test')).toHaveCount(0)
	// The box the themes are in, so Tab goes on to them.
	await expect
		.poll(() =>
			page.evaluate(
				() =>
					document.activeElement !== document.body
					&& document.activeElement?.contains(document.querySelector('article')),
			),
		)
		.toBe(true)
})

test('undoing an update by hand says too what goes with it', async ({ page }) => {
	const at = await site(page, {}, OLDER)
	// Off, and works only with the Root the update brings.
	at.changeElsewhere(['Root', 'Dark'])
	at.needsNewRoot('Test')
	await page.goto('/admin/themes')
	await card(page, 'Root').getByRole('button', { name: 'Update Root to' }).click()
	await themeSwitch(page, 'Test').click()
	await expect(bar(page)).toContainText('Test on')
	await card(page, 'Root').getByText('Versions').click()
	await expect(card(page, 'Root')).toContainText(
		'2.0.0 Visitors have this one. With it: Dark back to 1.0.0, Test off.',
	)
})

test("a theme's warnings are all on its card, and other pages lead there", async ({ page }) => {
	const at = await site(
		page,
		{ 'siteDesign.rebuildInput': () => ({ state: 'built', warnings: asJson(at.warnings) }) },
		OLDER,
	)
	const root = design.themeRows.releaseRows.find(({ name }) => name === 'Root')
	const warning = (cause: string) => ({
		themeId: root?.themeId ?? '',
		theme: 'Root',
		outcome: 'kept',
		severity: 'warning',
		cause,
		pieces: ['the token --sf-text-xl'],
		more: 0,
	})
	at.warnings = { list: [warning('The first cause'), warning('The second cause')], more: 3 }
	await page.goto('/glossary')
	await page.getByRole('button', { name: 'See them' }).click()
	await expect(page).toHaveURL(/\/admin\/themes$/)
	await expect(page.getByText("The site's themes have warnings")).toHaveCount(0)
	const named = card(page, 'Root')
	await named.getByText('2 warnings').click()
	for (const cause of ['The first cause', 'The second cause'])
		await expect(named.getByText(cause)).toBeVisible()
	await expect(page.getByText("3 more couldn't be listed")).toBeVisible()
	// They're of the version visitors have, not of one that's not published yet.
	await named.getByRole('button', { name: 'Update Root to' }).click()
	await expect(named).not.toContainText('warnings')
	await pressOnBar(page, discard(page))
	await expect(named).toContainText('2 warnings')
	// Not said again where they're listed.
	await page.reload()
	await expect(named).toContainText('2 warnings')
	await page.waitForLoadState('networkidle')
	await expect(page.getByText("The site's themes have warnings")).toHaveCount(0)
})

test("a theme's errors are in a box of their own, and other pages say there are errors", async ({
	page,
}) => {
	const at = await site(
		page,
		{ 'siteDesign.rebuildInput': () => ({ state: 'built', warnings: asJson(at.warnings) }) },
		OLDER,
	)
	const root = design.themeRows.releaseRows.find(({ name }) => name === 'Root')
	const found = (cause: string, severity: string) => ({
		themeId: root?.themeId ?? '',
		theme: 'Root',
		outcome: 'kept',
		severity,
		cause,
		pieces: ['the token --sf-text-xl'],
		more: 0,
	})
	at.warnings = {
		list: [found('A broken value', 'error'), found('An untidy value', 'warning')],
		more: 0,
	}
	await page.goto('/glossary')
	await expect(page.getByText("The site's themes have errors.")).toBeVisible()
	await page.getByRole('button', { name: 'See them' }).click()
	await expect(page.getByText("The site's themes have errors")).toHaveCount(0)
	const named = card(page, 'Root')
	await named.getByText('1 error', { exact: true }).click()
	await expect(named.getByText('A broken value')).toBeVisible()
	await expect(named.getByText('An untidy value')).toBeHidden()
	await named.getByText('1 warning', { exact: true }).click()
	await expect(named.getByText('An untidy value')).toBeVisible()
})

const darkSwitch = (page: Page) => page.getByRole('switch', { name: 'Dark mode' })
const htmlClass = (page: Page) => page.evaluate(() => document.documentElement.className)

test('with Dark off, a device asking for dark gets a light page: no switch for visitors, a greyed one for an admin', async ({
	page,
}) => {
	await page.emulateMedia({ colorScheme: 'dark' })
	const at = await site(page)
	await page.goto('/admin/themes')
	await expect(darkSwitch(page)).toBeChecked()
	await expect.poll(() => htmlClass(page)).toContain(DARK)

	await themeSwitch(page, 'Dark').click()
	await expect(darkSwitch(page)).toBeDisabled()
	await expect(darkSwitch(page)).not.toBeChecked()
	await expect.poll(() => htmlClass(page)).not.toContain(DARK)
	// Chrome sends the pointer nowhere while the page cross-fades.
	await finishFades(page)
	await darkSwitch(page).hover({ force: true })
	await expect(page.getByRole('tooltip')).toHaveText(/visitors don't see this switch/)
	await expect(darkSwitch(page)).toHaveAccessibleDescription(/visitors don't see this switch/)

	// Back on, it's dark again at once, as the device asks.
	await themeSwitch(page, 'Dark').click()
	await expect(darkSwitch(page)).toBeChecked()
	await expect.poll(() => htmlClass(page)).toContain(DARK)

	await themeSwitch(page, 'Dark').click()
	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)
	await expect(darkSwitch(page)).toBeDisabled()

	// A visitor, from the start.
	await fakeReplies(page, { 'session.get': null })
	await page.goto('/glossary')
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
	await expect(darkSwitch(page)).toHaveCount(0)
	await expect.poll(() => htmlClass(page)).not.toContain(DARK)
	expect(at.on).toHaveLength(2)
	// The editor's menu has no row for it either.
	await page.goto('/editor')
	await page.getByRole('button', { name: 'Editor actions' }).click()
	await expect(page.getByText('Dark mode')).toHaveCount(0)
})

const picker = (page: Page, mode: 'Light' | 'Dark') =>
	page.getByRole('combobox', { name: `${mode} theme` })
const lists = { 'adminPages.list': [], 'adminTags.list': [], listTagAssignments: [] }
// Dark as the light one, so a check tells a site's own two from those every check has.
const PAIR = { light: DARK, dark: 'theme-test' }
const drawnInPair = (at: Awaited<ReturnType<typeof site>>) =>
	at.drawnIn({ light: 'Dark', dark: 'Test' })

test('an admin picks the light and the dark theme: for them alone, then for everyone', async ({
	page,
	themeClass,
}) => {
	const at = await site(page, lists)
	await page.goto('/admin/themes')
	await expect(picker(page, 'Light')).toHaveText(/^\s*Root\s*Dark\s*Test\s*$/)
	// Never both: the dark one's list leaves out the light one.
	await expect(picker(page, 'Dark')).toHaveText(/^\s*None\s*Dark\s*Test\s*$/)
	await expect(picker(page, 'Dark').locator('option:checked')).toHaveText('Dark')
	await expect.poll(() => htmlClass(page)).toBe('')

	// The list of themes on is as it was: a pick alone is a change.
	await picker(page, 'Dark').selectOption('Test')
	await expect(bar(page)).toContainText('Test the dark theme')
	await picker(page, 'Light').selectOption('Dark')
	await expect(bar(page)).toContainText('Dark the light theme, Test the dark theme')
	await expect.poll(() => htmlClass(page)).toBe(PAIR.light)
	await expect(card(page, 'Dark')).toContainText('Styles the site in light mode.')
	await expect(card(page, 'Test')).toContainText('Styles the site in dark mode.')
	await useTheme(page, themeClass)

	await pressOnBar(page, publish(page))
	await expect(page.getByText('Published. Visitors see it')).toBeVisible()
	await expect(bar(page)).toHaveCount(0)
	expect(at.published).toEqual([
		expect.objectContaining({
			releaseIds: design.releaseIds,
			modes: { light: idOf('Dark'), dark: idOf('Test') },
		}),
	])

	await fakeReplies(page, { 'session.get': null })
	await page.goto('/glossary')
	await expect(darkSwitch(page)).not.toBeChecked()
	await expect.poll(() => htmlClass(page)).toBe(PAIR.light)
	await darkSwitch(page).click()
	await expect.poll(() => htmlClass(page)).toBe(PAIR.dark)
	await darkSwitch(page).click()
	await expect.poll(() => htmlClass(page)).toBe(PAIR.light)
})

test('with no dark theme the site is never dark, whatever was asked for or chosen before', async ({
	page,
}) => {
	await page.emulateMedia({ colorScheme: 'dark' })
	const at = await site(page)
	await page.goto('/admin/themes')
	// Chosen, as well as asked for.
	await darkSwitch(page).click()
	await darkSwitch(page).click()
	await expect.poll(() => htmlClass(page)).toBe(DARK)
	await picker(page, 'Light').selectOption('Test')
	await picker(page, 'Dark').selectOption('None')
	await expect(bar(page)).toContainText('Test the light theme, no dark theme')
	await expect.poll(() => htmlClass(page)).toBe('theme-test')
	await expect(darkSwitch(page)).toBeDisabled()
	await expect(darkSwitch(page)).toHaveAccessibleDescription(/The site has no dark theme/)
	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)

	await fakeReplies(page, { 'session.get': null })
	await page.goto('/glossary')
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
	await expect(darkSwitch(page)).toHaveCount(0)
	await expect.poll(() => htmlClass(page)).toBe('theme-test')

	// With one again, it's dark, as was chosen.
	at.drawnIn({ light: 'Test', dark: 'Dark' })
	await page.reload()
	await expect(darkSwitch(page)).toBeChecked()
	await expect.poll(() => htmlClass(page)).toBe(DARK)
})

test('a picked theme turned off goes back to the main theme, or to none, and on again is picked still', async ({
	page,
}) => {
	const at = await site(page)
	drawnInPair(at)
	// A press while the page cross-fades to its new look goes nowhere (docs/themes.md, "Light and
	// dark").
	const drawnAnew = async (name: string, isOn: boolean) => {
		await expect.poll(() => drawnWith(page, classOf(name))).toBe(isOn)
		await finishFades(page)
	}
	await page.goto('/admin/themes')
	for (const [name, said] of [
		['Dark', 'Dark off, Root the light theme'],
		['Test', 'Test off, no dark theme'],
	] as const) {
		await themeSwitch(page, name).click()
		await expect(bar(page)).toContainText(said)
		await drawnAnew(name, false)
		await themeSwitch(page, name).click()
		await expect(picker(page, 'Light').locator('option:checked')).toHaveText('Dark')
		await expect(picker(page, 'Dark').locator('option:checked')).toHaveText('Test')
		await drawnAnew(name, true)
		// It's back last in the list, or as it was: either way what's picked isn't a change.
		await expect(bar(page).getByText(/the light theme|no dark theme/)).toHaveCount(0)
	}
})

test('a theme picked somewhere else meanwhile is never published over', async ({ page }) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	await picker(page, 'Dark').selectOption('Test')
	await publishAs(page, () => at.drawnIn({ light: 'Test', dark: 'Dark' }))
	await expect(bar(page)).toContainText('The themes were changed somewhere else')
	// The press is over: said first, a publish could still be on its way.
	await expect(discard(page)).toBeEnabled()
	expect(at.published).toEqual([])
})

test("the editor's switch changes between the site's two, by its address too", async ({ page }) => {
	const at = await site(page, lists)
	drawnInPair(at)
	await page.goto('/editor')
	await expect(page.locator('.tiptap.page-document[contenteditable="true"]')).toBeVisible()
	const press = async () => {
		await page.getByRole('button', { name: 'Editor actions' }).click()
		await darkSwitch(page).click()
	}
	await expect.poll(() => htmlClass(page)).toBe(PAIR.light)
	await press()
	await expect.poll(() => htmlClass(page)).toBe(PAIR.dark)
	await press()
	await expect.poll(() => htmlClass(page)).toBe(PAIR.light)
})

test("a page is in the site's light or dark theme before the app is, as asked or as last chosen", async ({
	page,
}) => {
	const at = await site(page)
	drawnInPair(at)
	const isAppOff = { now: true }
	await page.route('**/glossary*', async (route) => {
		if (!isAppOff.now) return route.fallback()
		const answer = await route.fetch()
		const html = (await answer.text()).replace(
			/<script type="module"[^>]*>/,
			'<script type="off">',
		)
		return route.fulfill({ response: answer, body: html })
	})
	// Drawn with no app, then with it: the same.
	const opensIn = async (themeClass: string, isDark: boolean) => {
		isAppOff.now = true
		await page.goto('/glossary')
		await expect.poll(() => htmlClass(page)).toBe(themeClass)
		await expect(darkSwitch(page)).toHaveCount(0)
		isAppOff.now = false
		await page.goto('/glossary')
		await expect(darkSwitch(page)).toBeChecked({ checked: isDark })
		await expect.poll(() => htmlClass(page)).toBe(themeClass)
	}
	await opensIn(PAIR.light, false)
	await page.emulateMedia({ colorScheme: 'dark' })
	await opensIn(PAIR.dark, true)
	// The dark one may be the main theme, which the page has with no class.
	at.drawnIn({ light: 'Test', dark: 'Root' })
	await opensIn('', true)
	// Chosen against what the device asks for.
	await darkSwitch(page).click()
	await opensIn('theme-test', false)
	await page.emulateMedia({ colorScheme: 'light' })

	// A light theme of the person's own, over the site's.
	at.drawnIn({ light: 'Root', dark: 'Dark' })
	await page.evaluate(() => localStorage.setItem('darkMode', '{"ownLight":"theme-test"}'))
	await opensIn('theme-test', false)

	// And a dark one; both the same theme, they're the site's.
	await page.evaluate(() =>
		localStorage.setItem('darkMode', '{"ownDark":"theme-test","isDark":true}'),
	)
	await opensIn('theme-test', true)
	await page.evaluate(() =>
		localStorage.setItem(
			'darkMode',
			'{"ownLight":"theme-test","ownDark":"theme-test","isDark":true}',
		),
	)
	await opensIn(DARK, true)

	// Remembered by the release before, when the switch was given its two themes.
	drawnInPair(at)
	await page.evaluate(() =>
		localStorage.setItem('darkMode', '{"dark":"theme-dark","isDark":true}'),
	)
	await opensIn(PAIR.dark, true)
	await page.evaluate(() =>
		localStorage.setItem('darkMode', '{"light":"theme-test","isDark":false}'),
	)
	at.drawnIn({ light: 'Root', dark: 'Dark' })
	await opensIn('', false)
})

test("a person's own light theme is theirs alone, and doesn't hide what an admin picks", async ({
	page,
}) => {
	await page.addInitScript(() => localStorage.setItem('darkMode', '{"ownLight":"theme-test"}'))
	const at = await site(page)
	await page.goto('/admin/themes')
	await expect.poll(() => htmlClass(page)).toBe('theme-test')
	await picker(page, 'Light').selectOption('Dark')
	await expect.poll(() => htmlClass(page)).toBe(DARK)
	await pressOnBar(page, discard(page))
	await expect.poll(() => htmlClass(page)).toBe('theme-test')

	// It's the site's dark one, or off: the site's light one then.
	at.drawnIn({ light: 'Dark', dark: 'Test' })
	await page.goto('/glossary')
	await expect(darkSwitch(page)).not.toBeChecked()
	await expect.poll(() => htmlClass(page)).toBe(DARK)
	at.css = at.css.replace(/(--sitefreq-themes-on: [^;]*) theme-test/, '$1')
	at.drawnIn({ light: 'Root', dark: 'Dark' })
	await page.reload()
	await expect(darkSwitch(page)).not.toBeChecked()
	await expect.poll(() => htmlClass(page)).toBe('')
})

test('a right click on the dark mode switch lets anyone pick their own light and dark themes', async ({
	page,
	themeClass,
}) => {
	const at = await site(page, { 'session.get': null })
	await page.goto('/glossary')
	await darkSwitch(page).click({ button: 'right' })
	await expect(picker(page, 'Light')).toBeVisible()
	// It says the site's, and never offers one theme for both.
	await expect(picker(page, 'Light')).toHaveText(/^\s*The site's \(Root\)\s*Root\s*Test\s*$/)
	await expect(picker(page, 'Dark')).toHaveText(/^\s*The site's \(Dark\)\s*Dark\s*Test\s*$/)
	await expect(darkSwitch(page)).not.toBeChecked()

	await picker(page, 'Light').selectOption('Test')
	await expect.poll(() => htmlClass(page)).toBe('theme-test')
	await expect(picker(page, 'Light')).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(picker(page, 'Light')).toBeHidden()
	// From the keyboard, focus goes in and comes back. Safari gives a button none for a click.
	await darkSwitch(page).focus()
	await darkSwitch(page).dispatchEvent('contextmenu')
	await picker(page, 'Dark').focus()
	await page.keyboard.press('Escape')
	await expect(picker(page, 'Light')).toBeHidden()
	await expect(darkSwitch(page)).toBeFocused()

	// A plain press switches, and opens nothing.
	await darkSwitch(page).click()
	await expect.poll(() => htmlClass(page)).toBe(DARK)
	await expect(picker(page, 'Light')).toBeHidden()
	await darkSwitch(page).click()
	await expect.poll(() => htmlClass(page)).toBe('theme-test')

	// Remembered, and theirs alone.
	await page.goto('/glossary')
	await expect(darkSwitch(page)).not.toBeChecked()
	await expect.poll(() => htmlClass(page)).toBe('theme-test')
	expect(at.saves).toEqual([])

	await darkSwitch(page).click({ button: 'right' })
	await expect(picker(page, 'Light')).toHaveValue('theme-test')
	await useTheme(page, themeClass)
	await picker(page, 'Dark').selectOption('Root')
	await picker(page, 'Light').selectOption("The site's (Root)")
	// The site's light one is what they had picked for dark: that goes back to the site's too.
	await expect(picker(page, 'Dark')).toHaveValue('')
	await page.mouse.click(5, 300)
	await expect(picker(page, 'Light')).toBeHidden()
	await page.goto('/glossary')
	await expect(darkSwitch(page)).not.toBeChecked()
	await expect.poll(() => htmlClass(page)).toBe('')
})

test('the same choices are on the Account page, where a dark theme of their own gives a dark mode', async ({
	page,
}) => {
	const at = await site(page, {
		'session.get': { ...admin, roles: [] },
		'account.profile': {
			userId: 'ada',
			username: 'ada',
			firstName: 'Ada',
			lastName: 'Lovelace',
			displayName: 'Ada L',
			nickname: '',
			language: '',
			gender: null,
			email: 'ada@example.test',
			emailVerified: true,
		},
	})
	at.drawnIn({ light: 'Root' })
	await page.goto('/account')
	await expect(picker(page, 'Dark')).toBeVisible()
	await expect(darkSwitch(page)).toHaveCount(0)
	await expect(picker(page, 'Dark')).toHaveText(/The site's \(none\)/)
	await picker(page, 'Dark').selectOption('Test')
	await expect(darkSwitch(page)).not.toBeChecked()
	await darkSwitch(page).click()
	await expect.poll(() => htmlClass(page)).toBe('theme-test')
	await page.reload()
	await expect(darkSwitch(page)).toBeChecked()
	await expect.poll(() => htmlClass(page)).toBe('theme-test')
	await picker(page, 'Dark').selectOption("The site's (none)")
	await expect(darkSwitch(page)).toHaveCount(0)
	await expect.poll(() => htmlClass(page)).toBe('')
})

test("a person's own theme gives way where the site has it as the other one", async ({ page }) => {
	const at = await site(page, { 'session.get': null })
	await page.goto('/glossary')
	await darkSwitch(page).click({ button: 'right' })
	await picker(page, 'Light').selectOption('Test')
	at.drawnIn({ light: 'Root', dark: 'Test' })
	await page.goto('/glossary')
	await expect(darkSwitch(page)).not.toBeChecked()
	await expect.poll(() => htmlClass(page)).toBe('')
	await darkSwitch(page).click({ button: 'right' })
	const shown = (mode: 'Light' | 'Dark') => picker(page, mode).locator('option:checked')
	await expect(shown('Light')).toHaveText("The site's (Root)")
	await expect(shown('Dark')).toHaveText("The site's (Test)")
	// It doesn't come back with a pick for the other.
	await picker(page, 'Dark').selectOption('Dark')
	await expect(shown('Light')).toHaveText("The site's (Root)")
	await expect.poll(() => htmlClass(page)).toBe('')
})

test("going back to a site's having no dark theme takes the switch away, and its list", async ({
	page,
}) => {
	const at = await site(page, { 'session.get': null })
	at.drawnIn({ light: 'Root' })
	await page.goto('/glossary')
	await page.evaluate(() => localStorage.setItem('darkMode', '{"ownDark":"theme-test"}'))
	await page.reload()
	await darkSwitch(page).click({ button: 'right' })
	await picker(page, 'Dark').selectOption("The site's (none)")
	await expect(darkSwitch(page)).toHaveCount(0)
	await expect(picker(page, 'Dark')).toBeHidden()
})

test('an admin looking at unpublished changes is told why they pick no theme of their own', async ({
	page,
}) => {
	await site(page)
	await page.goto('/admin/themes')
	await picker(page, 'Light').selectOption('Test')
	await expect.poll(() => htmlClass(page)).toBe('theme-test')
	await darkSwitch(page).click({ button: 'right' })
	await expect(page.getByText('You can pick your own once')).toBeVisible()
	await page.keyboard.press('Escape')

	await pressOnBar(page, discard(page))
	await expect(bar(page)).toHaveCount(0)

	// Opened before a publish, the list has the themes as they are after it.
	const ownLight = page.locator('.own-themes').first().getByRole('combobox', { name: 'Light' })
	await darkSwitch(page).click({ button: 'right' })
	await expect(ownLight).toHaveText(/^\s*The site's \(Root\)\s*Root\s*Test\s*$/)
	await page.keyboard.press('Escape')
	await themeSwitch(page, 'Test').click()
	await pressOnBar(page, publish(page))
	await expect(bar(page)).toHaveCount(0)
	await darkSwitch(page).click({ button: 'right' })
	await expect(ownLight).toHaveText(/^\s*The site's \(Root\)\s*Root\s*$/)
})

test("a theme picked in one tab is another's too, and is kept when that one switches", async ({
	page,
	context,
}) => {
	await site(page, { 'session.get': null })
	await page.goto('/glossary')
	await page.waitForLoadState('networkidle')
	const second = await context.newPage()
	await site(second, { 'session.get': null })
	await second.goto('/glossary')
	await second.waitForLoadState('networkidle')
	await darkSwitch(page).click({ button: 'right' })
	await picker(page, 'Light').selectOption('Test')
	await expect.poll(() => htmlClass(second)).toBe('theme-test')
	await darkSwitch(second).click()
	await expect.poll(() => htmlClass(page)).toBe(DARK)
	await darkSwitch(second).click()
	await second.reload()
	await second.waitForLoadState('networkidle')
	await expect.poll(() => htmlClass(second)).toBe('theme-test')
})

test('where the browser blocks storage, the switch works and nothing is remembered', async ({
	page,
}) => {
	await page.addInitScript(() => {
		Object.defineProperty(window, 'localStorage', {
			get() {
				throw new DOMException('Blocked', 'SecurityError')
			},
		})
	})
	await page.emulateMedia({ colorScheme: 'dark' })
	await site(page)
	await page.goto('/glossary')
	await expect(darkSwitch(page)).toBeChecked()
	await darkSwitch(page).click()
	await expect(darkSwitch(page)).not.toBeChecked()
	await expect.poll(() => htmlClass(page)).toBe('')
})

test('with its stylesheet not loading, the page still opens', async ({ page }) => {
	await steadyRequests(page)
	await page.route('**/styles/sf-system*', (route) => route.abort())
	await fakeReplies(page, { 'session.get': null })
	await page.goto('/glossary')
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test("a stylesheet from before it said the light and the dark theme has Dark, where that's on", async ({
	page,
}) => {
	await page.emulateMedia({ colorScheme: 'dark' })
	const at = await site(page, { 'session.get': null })
	const { css } = at
	const opensWith = async (said: string, isDark: boolean) => {
		at.css = css.replace(/^:root \{ --sitefreq-themes-on: .*$/m, said)
		await page.goto('/glossary')
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
		await expect(darkSwitch(page)).toHaveCount(isDark ? 1 : 0)
		await expect.poll(() => htmlClass(page)).toBe(isDark ? DARK : '')
	}
	await opensWith(':root { --sitefreq-themes-on: theme-root theme-dark; }', true)
	await opensWith(':root { --sitefreq-themes-on: theme-root; }', false)
	// Nor which are on.
	await opensWith('', true)
})

test("the nav keeps no room for a switch that isn't there", async ({ page }) => {
	const nav = page.locator('.site-nav')
	const roomAtEnd = async () => {
		const [outer, last] = [await nav.boundingBox(), await lastShown.boundingBox()]
		if (!outer || !last) throw new Error('Not shown')
		return Math.round(outer.x + outer.width - last.x - last.width)
	}
	const at = await site(page)
	await page.goto('/glossary')
	let lastShown = darkSwitch(page)
	const room = await roomAtEnd()
	at.drawnIn({ light: 'Root' })
	await fakeReplies(page, { 'session.get': null })
	await page.goto('/glossary')
	await expect(darkSwitch(page)).toHaveCount(0)
	lastShown = nav.getByRole('button', { name: 'Log in' })
	expect(await roomAtEnd()).toBe(room)
})

test('the page stays dark while the stylesheet just published loads, and if it never does', async ({
	page,
}) => {
	await page.emulateMedia({ colorScheme: 'dark' })
	const at = await site(page, {
		'adminPages.list': [],
		'adminTags.list': [],
		listTagAssignments: [],
	})
	await page.goto('/admin/themes')
	await themeSwitch(page, 'Test').click()
	await page.goto('/admin/pages')
	await page.waitForLoadState('networkidle')
	// The first answer is what the page asks to have a fresh copy, the second what it draws with.
	let asked = 0
	await page.route('**/styles/sf-system*', async (route) => {
		if (++asked === 1) return route.fallback()
		await new Promise((done) => setTimeout(done, 800))
		return route.abort()
	})
	await pressOnBar(page, publish(page))
	await expect.poll(() => asked).toBe(2)
	await page.getByRole('button', { name: 'New page' }).click()
	await expect(page.locator('.tiptap.page-document[contenteditable="true"]')).toBeVisible()
	await expect.poll(() => htmlClass(page)).toContain(DARK)
	await expect(page.getByRole('alert')).toContainText("The site's new look couldn't be loaded")
	await expect.poll(() => htmlClass(page)).toContain(DARK)
	expect(at.published).toHaveLength(1)
})

// A theme file as one is written: its own, on Root.
const themeFile = (more: Record<string, Json> = {}) => {
	const root = design.themeRows.releaseRows.find(({ name }) => name === 'Root')
	const range = design.themeRows.releaseRows.find(({ name }) => name === 'Test')?.sitefreqRange
	return {
		engines: { sitefreq: range ?? '' },
		colorScheme: 'light',
		id: '00000000-0000-4000-8000-0000000000b1',
		name: 'Sea',
		class: 'theme-sea',
		version: '1.0.0',
		parent: { id: root?.themeId ?? '', versions: `^${root?.version ?? ''}` },
		tokens: { '--sf-radius-1': { value: { value: 9, unit: 'px' } } },
		...more,
	}
}
const pick = async (page: Page, content: unknown, name = 'sea.json') => {
	const chooser = page.waitForEvent('filechooser')
	await page.getByRole('button', { name: 'Add theme' }).click()
	await (
		await chooser
	).setFiles({
		name,
		mimeType: 'application/json',
		buffer: Buffer.from(typeof content === 'string' ? content : JSON.stringify(content)),
	})
}
const added = (page: Page) => page.getByRole('region', { name: 'Add a theme' })

test('a theme file is added off, and can be turned on', async ({ page }) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	await pick(page, themeFile())
	await expect(added(page)).toContainText('Sea 1.0.0 added. Visitors see no change.')
	await expect(added(page).getByText('Sea 1.0.0 added')).toBeFocused()
	await expect(names(page, 'Off')).toHaveText(['Sea'])
	expect(at.saves).toEqual(['install Sea from 7'])
	await expect(bar(page), 'nothing visitors see has changed').toHaveCount(0)
	await themeSwitch(page, 'Sea').click()
	await expect(bar(page)).toContainText('Sea on')
	await expect.poll(() => drawnWith(page, 'theme-sea')).toBe(true)
	await added(page).getByRole('button', { name: 'Close' }).click()
	await expect(page.getByRole('button', { name: 'Add theme' })).toBeFocused()
	await expect(added(page)).not.toContainText('added.')
	// The same again is there already.
	await pick(page, themeFile())
	await expect(added(page)).toContainText('Version 1.0.0 of this theme is already installed')
	expect(at.saves).toHaveLength(1)
})

test('a file that is refused is stored nowhere, with every reason said', async ({ page }) => {
	const at = await site(page)
	await page.goto('/admin/themes')
	const cases: [string, unknown, RegExp[]][] = [
		['not JSON', 'body { color: red }', [/can't be read as JSON/]],
		['not a theme', { hello: 'there' }, [/id: /, /version: /]],
		[
			'two faults',
			themeFile({ tokens: { '--sf-nothing': { value: 1 }, '--sf-neither': { value: 1 } } }),
			[/--sf-nothing/, /--sf-neither/],
		],
		[
			'a Root this site has not got',
			themeFile({ parent: { ...themeFile().parent, versions: '^99.0.0' } }),
			[/works with Root \^99\.0\.0.*update Root and publish that first/],
		],
	]
	for (const [why, content, reasons] of cases) {
		await pick(page, content, `${why}.json`)
		await expect(added(page).getByText(`${why}.json wasn't added.`), why).toBeFocused()
		for (const reason of reasons) await expect(added(page), why).toContainText(reason)
	}
	// A great many are cut short, and the page never grows past the screen's width.
	const unknown = Array.from({ length: 500 }, (_, i) => [
		`--sf-${'x'.repeat(200)}${i}`,
		{ value: 1 },
	])
	await page.setViewportSize({ width: 390, height: 800 })
	await pick(page, themeFile({ tokens: Object.fromEntries(unknown) }), 'many.json')
	await expect(added(page)).toContainText('And 470 more like these.')
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
		),
	).toBe(true)
	expect(at.saves).toEqual([])
	await expect(names(page, 'Off')).toHaveCount(0)
})

test('a theme says where it comes from only where Sitefreq knows', async ({ page }) => {
	await site(page)
	await page.goto('/admin/themes')
	// As long as a name may be, with nowhere to break it.
	const name = `Root${'x'.repeat(60)}`
	await pick(page, themeFile({ name, author: 'sitefreq' }))
	await expect(card(page, 'Root')).toContainText('Comes with Sitefreq.')
	await expect(card(page, name)).toContainText(
		'Styles the parts of a page with the class theme-sea.',
	)
	await expect(card(page, name)).not.toContainText('Comes with Sitefreq')
	// However long its name, on the card and in the bar.
	await page.setViewportSize({ width: 390, height: 800 })
	await themeSwitch(page, name).click()
	await expect(publish(page)).toBeInViewport({ ratio: 1 })
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
		),
	).toBe(true)
})

test('a theme with something untidy is added, with what was found', async ({ page }) => {
	await site(page)
	await page.goto('/admin/themes')
	// Made by no rule of it, so it does nothing.
	await pick(
		page,
		themeFile({
			madeProperties: { 'letter-spacing': { value: { value: 1, unit: 'px' } } },
		}),
	)
	await expect(added(page)).toContainText('Sea 1.0.0 added, with a warning.')
	await expect(names(page, 'Off')).toHaveText(['Sea'])
})
