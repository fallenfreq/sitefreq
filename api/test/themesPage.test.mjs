// From api/: pnpm test, which builds dist/ first. The themes page's calls (T-232), as an admin's page
// makes them: the read, publishing which themes are on, and deleting a release. The list's rules are
// in enabledList.test.mjs and enabledThemes.test.mjs.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import semver from 'semver'
import { joinedRows } from '../dist/domain/joinedRows.js'
import { installPlatformRelease, platformReleaseRows } from '../dist/domain/platformInstall.js'
import {
	PLATFORM_MODES,
	isPlatformRelease,
	platformReleases,
} from '../dist/domain/platformReleases.js'
import { seed } from '../dist/domain/seed.js'
import {
	readDesignForRebuild,
	readSiteDesign,
	readStoredStylesheet,
} from '../dist/domain/siteDesign.js'
import { buildStylesheet } from '../dist/domain/stylesheetBuilder.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { siteDesign } from '../dist/schemas/siteDesign.js'
import { dark, engines, root, storeFile } from './themeFiles.mjs'

const BUILD = '1797689406521'
const TAB = '00000000-0000-4000-8000-00000000000a'
const OTHER_TAB = '00000000-0000-4000-8000-00000000000b'
const lilacOnRoot = {
	engines,
	colorScheme: 'light',
	id: crypto.randomUUID(),
	name: 'Lilac',
	class: 'theme-lilac',
	version: '1.0.0',
	parent: { id: root.id, versions: `^${root.version}` },
	tokens: {
		'--sf-primary': {
			value: { colorSpace: 'srgb', components: [0.1, 0.2, 0.3], alpha: 1 },
		},
	},
}
const NEXT_ROOT = semver.inc(root.version, 'patch')
const WARNINGS = {
	list: [
		{
			themeId: root.id,
			theme: 'Root',
			outcome: 'deprecated',
			severity: 'warning',
			cause: 'An older name',
			pieces: ['the token --sf-text-xl'],
			more: 0,
		},
	],
	more: 0,
}

// The seeded site and an admin's calls. What a tab sends says which tab, and the release it's of.
async function site({ roles = ['admin'], d1 = createMemoryD1() } = {}) {
	const db = drizzle(d1)
	await seed(db)
	const dropped = []
	const calls = appRouter.createCaller({
		db,
		session: { checkedUser: async () => roles && { roles } },
		buildStamp: async () => BUILD,
		dropCachedStylesheet: async () => void dropped.push('dropped'),
	}).siteDesign
	const save = { savedFrom: TAB, stamp: BUILD }
	const read = () => calls.themes()
	const idOf = async (themeId, version) =>
		(await read()).releases.find((r) => r.themeId === themeId && r.version === version)?.id
	// Publishes these releases with a stylesheet marked by `css`, from the version read now.
	const publish = async (releaseIds, css, more = {}) =>
		calls.publishThemes({
			...save,
			releaseIds,
			modes: {},
			css,
			enabledTokens: [],
			publishedThemes: { on: ['theme-root'], light: 'theme-root' },
			warnings: WARNINGS,
			madeFromVersion: (await read()).version,
			...more,
		})
	const remove = async (releaseId, more = {}) =>
		calls.deleteRelease({
			...save,
			releaseId,
			madeFromVersion: (await read()).version,
			...more,
		})
	const count = (table) => d1.prepare(`SELECT count(*) AS n FROM ${table}`).first('n')
	return { d1, db, calls, save, read, idOf, publish, remove, count, dropped }
}

const on = ({ enabled }) => enabled.map(({ themeId, version }) => `${themeId} ${version}`)
const ROOT = `${root.id} ${root.version}`
const DARK = `${dark.id} ${dark.version}`

test('the page reads the themes on, every release, the widths, and the version they are at', async () => {
	const at = await site()
	await storeFile(at.db, { ...root, version: NEXT_ROOT })
	const themes = await at.read()
	assert.deepEqual(on(themes), [ROOT, DARK])
	assert.deepEqual(
		themes.releases
			.map(({ name, version, author, parentThemeId }) => [
				name,
				version,
				author,
				parentThemeId,
			])
			// As numbers, so 1.0.10 comes after 1.0.9.
			.toSorted((a, b) => a.join().localeCompare(b.join(), 'en', { numeric: true })),
		[
			['Dark', dark.version, 'sitefreq', root.id],
			['Root', root.version, 'sitefreq', null],
			['Root', NEXT_ROOT, 'sitefreq', null],
		],
	)
	const { collapseThresholds } = await readSiteDesign(at.db)
	assert.ok(collapseThresholds.length > 0)
	assert.deepEqual(themes.collapseThresholds, collapseThresholds)
	assert.equal(themes.version, (await at.calls.rebuildInput()).version)
	// No stylesheet of this release's is stored yet, so there's nothing it warned about.
	assert.deepEqual(themes.warnings, { list: [], more: 0 })
})

test('a site not set up yet has no theme on', async () => {
	const d1 = createMemoryD1()
	const { siteDesign: calls } = appRouter.createCaller({
		db: drizzle(d1),
		session: { checkedUser: async () => ({ roles: ['admin'] }) },
		buildStamp: async () => BUILD,
	})
	const { enabled, releases } = await calls.themes()
	assert.deepEqual([enabled, releases], [[], []])
})

test('a publish changes the themes on and the stylesheet together, and drops the cached copy', async () => {
	const at = await site()
	const before = await at.read()
	await at.publish([await at.idOf(root.id, root.version)], '.root-alone {}')
	const after = await at.read()
	assert.deepEqual(on(after), [ROOT])
	assert.equal((await readStoredStylesheet(at.db)).css, '.root-alone {}')
	assert.equal(after.version, before.version + 1)
	assert.deepEqual(after.warnings, WARNINGS)
	assert.deepEqual(at.dropped, ['dropped'])
	// It's this release's stylesheet, so no admin's page builds it again.
	assert.deepEqual(await at.calls.rebuildInput(), { state: 'built', warnings: WARNINGS })
})

test('a publish whose list cannot be stored stores no stylesheet either', async () => {
	const at = await site()
	const rootId = await at.idOf(root.id, root.version)
	await at.publish([rootId, await at.idOf(dark.id, dark.version)], '.both {}')
	const before = await at.read()
	// The list is the last thing written.
	await at.d1.exec(
		"CREATE TRIGGER list_fails BEFORE INSERT ON enabled_themes BEGIN SELECT RAISE(ABORT, 'no'); END;",
	)
	await assert.rejects(at.publish([rootId], '.root-alone {}'))
	assert.deepEqual(await at.read(), before)
	assert.equal((await readStoredStylesheet(at.db)).css, '.both {}')
})

test("another release's warnings are not read, as they may be in a form of its own", async () => {
	const at = await site()
	const { version } = await at.read()
	await at.db.update(siteDesign).set({
		madeFromVersion: version,
		version: version + 1,
		savedFrom: null,
		stylesheetStamp: 'another release',
		stylesheetWarnings: JSON.stringify({ inAnotherForm: true }),
	})
	assert.deepEqual((await at.read()).warnings, { list: [], more: 0 })
})

test('themes that cannot be on are refused in words, and nothing changes', async () => {
	const at = await site()
	const stored = await readStoredStylesheet(at.db)
	const darkId = await at.idOf(dark.id, dark.version)
	for (const [releaseIds, message] of [
		[[], /needs at least one theme on/],
		[[darkId], /Dark is built on Root, which must be on/],
	])
		await assert.rejects(at.publish(releaseIds, '.no {}'), { code: 'BAD_REQUEST', message })
	assert.deepEqual(on(await at.read()), [ROOT, DARK])
	assert.deepEqual(await readStoredStylesheet(at.db), stored)
})

test('an update is a chain of saves: anyone else saving at any point of it refuses the rest', async () => {
	// Root's next release, installed then published from one version, with somebody else's save
	// before the first (0) or the second (1), or none.
	for (const interruptedBefore of [0, 1, undefined]) {
		const at = await site()
		const { version } = await at.read()
		const darkId = await at.idOf(dark.id, dark.version)
		const next = await site()
		await storeFile(next.db, { ...root, version: NEXT_ROOT })
		const nextId = await next.idOf(root.id, NEXT_ROOT)
		const rows = await next.calls.releaseRows({ releaseIds: [nextId] })
		// The other admin turns Dark off.
		const other = async () =>
			at.publish([await at.idOf(root.id, root.version)], '.theirs {}', {
				savedFrom: OTHER_TAB,
			})
		const steps = [
			() => at.calls.installTheme({ ...at.save, rows, madeFromVersion: version }),
			() => at.publish([nextId, darkId], '.mine {}', { madeFromVersion: version + 1 }),
		]
		const run = async () => {
			for (const [index, step] of steps.entries()) {
				if (index === interruptedBefore) await other()
				await step()
			}
		}
		if (interruptedBefore === undefined) {
			await run()
			assert.deepEqual(on(await at.read()), [`${root.id} ${NEXT_ROOT}`, DARK])
			continue
		}
		await assert.rejects(run(), { code: 'CONFLICT', message: /saved somewhere else/ })
		assert.deepEqual(on(await at.read()), [ROOT])
		assert.equal((await readStoredStylesheet(at.db)).css, '.theirs {}')
	}
})

test('a publish sent again after a lost answer changes nothing more', async () => {
	const at = await site()
	const { version } = await at.read()
	const releaseIds = [await at.idOf(root.id, root.version)]
	const once = () => at.publish(releaseIds, '.root-alone {}', { madeFromVersion: version })
	await once()
	const after = await at.read()
	// The trigger takes a tab's own save only at a higher version, so this one is refused.
	await assert.rejects(once(), { code: 'CONFLICT' })
	assert.deepEqual(await at.read(), after)
})

test('a release that is off is deleted with its rows, and what is on stays as it was', async () => {
	const at = await site()
	const tables = ['theme_releases', 'parts', 'theme_rules', 'theme_settings', 'themes']
	const counts = () => Promise.all(tables.map(at.count))
	const before = await counts()
	const css = buildStylesheet(await readSiteDesign(at.db)).css
	const id = await storeFile(at.db, { ...root, version: NEXT_ROOT })
	const { version } = await at.read()
	await at.remove(id)
	assert.deepEqual(await counts(), before)
	assert.equal(buildStylesheet(await readSiteDesign(at.db)).css, css)
	// A design save, so a publish made before it is refused.
	assert.equal((await at.read()).version, version + 1)
	// Gone already, as when its answer was lost.
	await at.remove(id)
	assert.equal((await at.read()).version, version + 1)
})

test("a theme goes with its last release, once it's off and nothing is built on it", async () => {
	const at = await site()
	const [rootId, darkId] = [
		await at.idOf(root.id, root.version),
		await at.idOf(dark.id, dark.version),
	]
	const meadow = await storeFile(at.db, {
		...root,
		id: '00000000-0000-4000-8000-0000000000a2',
		author: undefined,
		name: 'Meadow',
		class: 'theme-meadow',
		version: '1.0.0',
	})
	await assert.rejects(at.remove(darkId), {
		code: 'BAD_REQUEST',
		message: `Dark ${dark.version} is on: turn it off, or switch it to another version, first`,
	})
	await at.publish([meadow], '.meadow {}')
	await assert.rejects(at.remove(rootId), {
		code: 'BAD_REQUEST',
		message: 'Dark is built on Root: delete Dark first',
	})
	await at.remove(darkId)
	await at.remove(rootId)
	assert.deepEqual(
		(await at.read()).releases.map(({ name }) => name),
		['Meadow'],
	)
	assert.equal(await at.count('themes'), 1)
})

test('a delete is refused when the design changed since, and deletes nothing', async () => {
	const at = await site()
	const id = await storeFile(at.db, { ...root, version: NEXT_ROOT })
	const { version } = await at.read()
	await at.publish([id, await at.idOf(dark.id, dark.version)], '.theirs {}', {
		savedFrom: OTHER_TAB,
	})
	const rootId = await at.idOf(root.id, root.version)
	await assert.rejects(at.remove(rootId, { madeFromVersion: version }), {
		code: 'CONFLICT',
		message: /saved somewhere else/,
	})
	assert.equal(await at.idOf(root.id, root.version), rootId)
})

test("only an admin's page of this release reads, publishes or deletes", async () => {
	const at = await site()
	const id = await at.idOf(root.id, root.version)
	const older = { stamp: 'older' }
	await assert.rejects(at.publish([id], '.a {}', older), { code: 'CONFLICT' })
	// Said before anything about the rest of what it sent, which that release may not have had.
	await assert.rejects(at.publish([id], '.a {}', { ...older, modes: undefined }), {
		code: 'CONFLICT',
		message: /older release of the site: reload it/,
	})
	await assert.rejects(at.remove(id, older), { code: 'CONFLICT' })
	for (const [roles, code] of [
		[[], 'FORBIDDEN'],
		[null, 'UNAUTHORIZED'],
	]) {
		const { calls, save } = await site({ roles })
		const sent = { ...save, madeFromVersion: 1 }
		await assert.rejects(calls.themes(), { code })
		await assert.rejects(calls.deleteRelease({ ...sent, releaseId: id }), { code })
		await assert.rejects(
			calls.publishThemes({
				...sent,
				releaseIds: [id],
				css: '',
				enabledTokens: [],
				publishedThemes: { on: ['theme-root'], light: 'theme-root' },
				warnings: WARNINGS,
			}),
			{ code },
		)
	}
})

test('the releases Sitefreq brings are listed as their files have them', () => {
	assert.deepEqual(
		platformReleases,
		[root, dark].map((file) => ({
			themeId: file.id,
			version: file.version,
			name: file.name,
			author: file.author,
			activationClass: file.class,
			parentThemeId: file.parent?.id ?? null,
			parentVersions: file.parent?.versions ?? null,
		})),
	)
	assert.equal(isPlatformRelease({ themeId: root.id, version: root.version }), true)
	assert.equal(isPlatformRelease({ themeId: root.id, version: NEXT_ROOT }), false)
})

// A site on a Root and Dark from before the last update, and an admin's page updating it.
const OLD_ROOT = { ...root, version: '2.0.0' }
const OLD_DARK = { ...dark, version: '1.0.0', parent: { ...dark.parent, versions: '^2.0.0' } }
async function olderSite() {
	const at = await site()
	const older = [await storeFile(at.db, OLD_ROOT), await storeFile(at.db, OLD_DARK)]
	await at.publish(older, '.older {}')
	for (const file of [dark, root]) await at.remove(await at.idOf(file.id, file.version))
	return at
}
const NEWEST = platformReleases.map(({ themeId, version }) => ({ themeId, version }))
// As themesPublish.ts sends it: each save made from the version the one before it made.
async function update(at, beforeSave = () => Promise.resolve()) {
	let { version } = await at.read()
	const releaseIds = []
	let saves = 0
	for (const release of NEWEST)
		releaseIds.push(
			await installPlatformRelease(release, {
				installState: (themeId) => at.calls.installState({ themeId }),
				releaseRows: (ids) => at.calls.releaseRows({ releaseIds: ids }),
				storeRelease: async ({ rows }) => {
					await beforeSave(saves++)
					await at.calls.installTheme({ ...at.save, rows, madeFromVersion: version })
					version++
				},
			}),
		)
	await beforeSave(saves)
	const css = '.newest {}'
	await at.publish(releaseIds, css, { madeFromVersion: version })
}

test('an update installs Root, then the Dark built on it, and turns both on', async () => {
	const at = await olderSite()
	assert.deepEqual(on(await at.read()), [`${root.id} 2.0.0`, `${dark.id} 1.0.0`])
	await update(at)
	assert.deepEqual(on(await at.read()), [ROOT, DARK])
	// The older ones stay, to go back to.
	assert.equal((await at.read()).releases.length, 4)
})

test('an update stopped at any save leaves the site as it was, and the next one finishes', async () => {
	for (const stopAt of [0, 1, 2]) {
		const at = await olderSite()
		await assert.rejects(
			update(at, async (save) => {
				if (save === stopAt) throw new Error('The tab closed')
			}),
			/The tab closed/,
		)
		assert.deepEqual(on(await at.read()), [`${root.id} 2.0.0`, `${dark.id} 1.0.0`])
		assert.equal((await readStoredStylesheet(at.db)).css, '.older {}')
		await update(at)
		assert.deepEqual(on(await at.read()), [ROOT, DARK])
		assert.equal((await at.read()).releases.length, 4, 'nothing twice')
	}
})

test("an update refuses the rest once anyone else has saved, whichever save it's at", async () => {
	for (const cutInAt of [0, 1, 2]) {
		const at = await olderSite()
		const theirs = [await at.idOf(root.id, '2.0.0')]
		await assert.rejects(
			update(at, async (save) => {
				if (save === cutInAt)
					await at.publish(theirs, '.theirs {}', { savedFrom: OTHER_TAB })
			}),
			{ code: 'CONFLICT' },
		)
		assert.deepEqual(on(await at.read()), [`${root.id} 2.0.0`])
		assert.equal((await readStoredStylesheet(at.db)).css, '.theirs {}')
	}
})

test('a stylesheet built from the files is the one built from them installed', async () => {
	const at = await site()
	const stored = await readSiteDesign(at.db)
	const rows = NEWEST.map(platformReleaseRows)
	const fromFiles = buildStylesheet({
		releaseIds: rows.map(({ releaseRows }) => releaseRows[0].id),
		modes: PLATFORM_MODES,
		themeRows: joinedRows(rows),
		collapseThresholds: stored.collapseThresholds,
	})
	assert.deepEqual(fromFiles, buildStylesheet(stored))
})

test('the stylesheet says which themes it was built from, in order, and the light and the dark one, as its build does', async () => {
	const at = await site()
	const lilac = await storeFile(at.db, lilacOnRoot)
	const said = async () => {
		const { css, publishedThemes } = buildStylesheet(await readSiteDesign(at.db))
		return { css: /^:root \{ (--sitefreq-.*;) \}$/m.exec(css)?.[1], publishedThemes }
	}
	assert.deepEqual(await said(), {
		css: '--sitefreq-themes-on: theme-root theme-dark; --sitefreq-light-theme: theme-root; --sitefreq-dark-theme: theme-dark;',
		publishedThemes: {
			on: ['theme-root', 'theme-dark'],
			light: 'theme-root',
			dark: 'theme-dark',
		},
	})
	const rootId = await at.idOf(root.id, root.version)
	await at.publish([rootId], '.a {}')
	assert.deepEqual(await said(), {
		css: '--sitefreq-themes-on: theme-root; --sitefreq-light-theme: theme-root;',
		publishedThemes: { on: ['theme-root'], light: 'theme-root' },
	})
	await at.publish([rootId, lilac], '.b {}', { modes: { light: lilacOnRoot.id, dark: root.id } })
	assert.deepEqual(await said(), {
		css: '--sitefreq-themes-on: theme-root theme-lilac; --sitefreq-light-theme: theme-lilac; --sitefreq-dark-theme: theme-root;',
		publishedThemes: {
			on: ['theme-root', 'theme-lilac'],
			light: 'theme-lilac',
			dark: 'theme-root',
		},
	})
})

test('anyone can read the themes to pick from: those the site could be drawn in', async () => {
	const at = await site()
	const visitor = appRouter.createCaller({
		db: at.db,
		session: { checkedUser: async () => null },
	}).themes
	const pickable = async () => visitor.listPickable()
	const [Root, Dark, Lilac] = [
		{ class: 'theme-root', name: 'Root' },
		{ class: 'theme-dark', name: 'Dark' },
		{ class: 'theme-lilac', name: 'Lilac' },
	]
	const lilac = await storeFile(at.db, lilacOnRoot)
	// Installed, and off.
	assert.deepEqual(await pickable(), [Root, Dark])
	const ids = [
		await at.idOf(root.id, root.version),
		await at.idOf(dark.id, dark.version),
		lilac,
	]
	await at.publish(ids, '.a {}')
	assert.deepEqual(await pickable(), [Root, Dark, Lilac])
	// With another main theme, what's built on Root can't be.
	const sea = await storeFile(at.db, {
		...lilacOnRoot,
		id: crypto.randomUUID(),
		name: 'Sea',
		class: 'theme-sea',
		parent: undefined,
	})
	await at.publish([sea, ...ids], '.b {}')
	assert.deepEqual(await pickable(), [{ class: 'theme-sea', name: 'Sea' }])
})

test('the light and the dark theme are stored with the list, or nothing is', async () => {
	const at = await site()
	const lilac = await storeFile(at.db, lilacOnRoot)
	const [rootId, darkId] = [
		await at.idOf(root.id, root.version),
		await at.idOf(dark.id, dark.version),
	]
	const modes = async () => JSON.parse(JSON.stringify((await at.read()).modes))
	assert.deepEqual(await modes(), { dark: dark.id })
	const both = { light: lilacOnRoot.id, dark: dark.id }
	await at.publish([rootId, darkId, lilac], '.both {}', { modes: both })
	assert.deepEqual(await modes(), both)
	// The rebuild after an update builds with them too.
	assert.deepEqual((await readDesignForRebuild(at.db, 'the next build')).input.modes, both)

	const refused = async (releaseIds, picked) => {
		await assert.rejects(at.publish(releaseIds, '.no {}', { modes: picked }), {
			code: 'BAD_REQUEST',
			message: /light and dark themes are two that are on/,
		})
		assert.deepEqual(await modes(), both)
		assert.equal((await readStoredStylesheet(at.db)).css, '.both {}')
	}
	await refused([rootId, darkId], both)
	await refused([rootId, darkId, lilac], { light: dark.id, dark: dark.id })
	await refused([rootId, darkId, lilac], { light: root.id })

	// One picked before doesn't keep its theme on.
	await at.publish([rootId], '.root {}')
	assert.deepEqual(await modes(), {})
})
