// From api/: pnpm test, which builds dist/ first. Installing a theme (T-180) as an admin's page
// does: the file checked with the design's calls, then its rows sent to be stored.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import superjson from 'superjson'
import { seed } from '../dist/domain/seed.js'
import { checkThemeInstall } from '../dist/domain/themeInstall.js'
import { themePieces } from '../dist/domain/themePieces.js'
import { listEnabledThemes, setEnabledThemes } from '../dist/domain/themes.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { siteDesign } from '../dist/schemas/siteDesign.js'
import { LAST_CHANGE_FOR_THEMES } from '../dist/version.js'
import { dark, root, storeFile } from './themeFiles.mjs'

const BUILD = '1797689406521'
const TAB = '00000000-0000-4000-8000-00000000000a'
const px = (value) => ({ value, unit: 'px' })
const engines = { sitefreq: `>=${LAST_CHANGE_FOR_THEMES}` }
const without = (object, key) =>
	Object.fromEntries(Object.entries(object).filter(([name]) => name !== key))

// A child of Root, clean, giving a part of its own to its one rule.
const kid = {
	engines,
	id: '00000000-0000-4000-8000-0000000000c1',
	name: 'Kid',
	class: 'theme-kid',
	version: '1.0.0',
	parent: { id: root.id, versions: `^${root.version}` },
	parts: { glow: { label: 'Glow', type: '<length>', default: px(1) } },
	rules: [
		{ classes: ['sf-chip'], properties: { 'letter-spacing': { value: { part: 'glow' } } } },
	],
}
// A main theme, clean: Root's tokens and one rule.
const main = {
	engines,
	id: '00000000-0000-4000-8000-0000000000c2',
	name: 'Main',
	class: 'theme-main',
	version: '1.0.0',
	tokens: root.tokens,
	parts: { glow: { label: 'Glow', type: '<length>', default: px(1) } },
	madeProperties: { 'word-spacing': { value: { part: 'glow' } } },
	rules: [{ classes: ['sf-chip'], makes: ['word-spacing'] }],
}

const overTheWire = (value) => superjson.parse(superjson.stringify(value))

// The seeded site, and an admin's page on it.
async function site({ roles = ['admin'] } = {}) {
	const d1 = createMemoryD1()
	const db = drizzle(d1)
	await seed(db)
	const { siteDesign: calls } = appRouter.createCaller({
		db,
		session: { checkedUser: async () => ({ roles }) },
		buildStamp: async () => BUILD,
		// A theme that's off changes nothing visitors are served.
		dropCachedStylesheet: async () => assert.fail('An install drops no stylesheet'),
	})
	const asked = []
	const check = (file) =>
		checkThemeInstall(file, {
			installState: async (themeId) => overTheWire(await calls.installState({ themeId })),
			releaseRows: async (releaseIds) => {
				asked.push(...releaseIds)
				return overTheWire(await calls.releaseRows({ releaseIds }))
			},
		})
	const send = (ready, more = {}) =>
		calls.installTheme({
			...overTheWire({ rows: ready.rows, madeFromVersion: ready.madeFromVersion }),
			savedFrom: TAB,
			stamp: BUILD,
			...more,
		})
	const install = async (file) => {
		const ready = await check(file)
		assert.equal(ready.state, 'ready', JSON.stringify(ready))
		await send(ready)
		return ready
	}
	// How many rows every table holds, and the design's version.
	const stored = async () => {
		const { results } = await d1
			.prepare(
				"SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
			)
			.all()
		const counts = {}
		for (const { name } of results)
			counts[name] = await d1.prepare(`SELECT count(*) AS n FROM "${name}"`).first('n')
		return { ...counts, version: (await db.select().from(siteDesign).get()).version }
	}
	return { d1, db, calls, check, send, install, stored, asked }
}

const causes = (check) => {
	assert.equal(check.state, 'refused', JSON.stringify(check))
	return check.reasons.map(({ piece, cause }) => `${piece}: ${cause}`)
}
// Checks a file is refused with one reason, and gives it.
const refusal = async (at, file) => {
	const [cause, ...rest] = causes(await at.check(file))
	assert.deepEqual(rest, [])
	return cause
}

test('a clean theme installs whole and off, as a design save that leaves the stored stylesheet', async () => {
	const at = await site()
	await at.db
		.update(siteDesign)
		.set({ version: 9, madeFromVersion: (await at.stored()).version, stylesheetStamp: BUILD })
	const on = await listEnabledThemes(at.db)
	for (const file of [main, kid]) {
		const before = (await at.stored()).version
		const { warnings, rows } = await at.install(file)
		assert.deepEqual(warnings, [])
		assert.equal((await at.stored()).version, before + 1)
		// Read back as it was sent.
		const [release] = rows.releaseRows
		const read = await at.calls.releaseRows({ releaseIds: [release.id] })
		assert.deepEqual(
			themePieces(read, [release.id])[0].record,
			themePieces(rows, [release.id])[0].record,
		)
		assert.equal(read.settingRows.length, rows.settingRows.length)
	}
	assert.deepEqual(await listEnabledThemes(at.db), on)
	const record = await at.db.select().from(siteDesign).get()
	assert.deepEqual([record.stylesheetStamp, record.savedFrom], [BUILD, TAB])
})

test('the same ID and version is already installed, whatever the file holds now', async () => {
	const at = await site()
	const before = await at.stored()
	for (const file of [
		root,
		{ ...root, note: 'Changed.' },
		{ ...root, author: 'someone' },
		{ id: root.id, version: root.version, engines, nonsense: true },
	]) {
		const check = await at.check(file)
		assert.equal(check.state, 'alreadyInstalled')
		assert.match(check.message, /A changed file needs a new version/)
	}
	assert.deepEqual(await at.stored(), before)
})

test('a file from a newer Sitefreq is refused before its schema, whatever it holds', async () => {
	const at = await site()
	assert.equal(
		await refusal(at, { engines: { sitefreq: '>=99.4.0' }, id: 7, layers: [] }),
		'the theme: It needs Sitefreq 99.4 or later. Update the platform, then install it',
	)
	// Not one form: today's schema says so.
	assert.match(await refusal(at, { ...kid, engines: { sitefreq: '*' } }), /^engines\.sitefreq: /)
})

test('a file made before the last change for themes is refused for now, before its schema', async () => {
	const at = await site()
	// 0.0.0 is before any last change: what a release made before it is stored as (T-297).
	for (const file of [kid, { ...kid, parent: root.id }])
		assert.match(
			await refusal(at, { ...file, engines: { sitefreq: '>=0.0.0' } }),
			/^the theme: It was made on Sitefreq 0\.0, before the last change to what themes can use \(.*Installing such a theme comes later$/,
		)
})

test("a file today's schema refuses, or that can't become rows, says every fault", async () => {
	const at = await site()
	assert.deepEqual(
		causes(
			await at.check({
				...kid,
				colour: 'red',
				rules: [{ classes: ['sf-gone'], properties: { opacity: { value: 1 } } }],
			}),
		).toSorted(),
		[
			'rules.0.classes.0: This release of Sitefreq has no class sf-gone',
			'the file: Unrecognized key: "colour"',
		],
	)
	const reads = (part) => ({ opacity: { value: { part } } })
	assert.equal(
		causes(
			await at.check({
				...kid,
				rules: [
					{ classes: ['sf-chip'], properties: reads('gone') },
					{ classes: ['sf-badge'], properties: reads('away') },
				],
			}),
		).length,
		2,
	)
	assert.match(
		await refusal(at, { ...kid, parent: { id: kid.id, versions: '^1.0.0' } }),
		/names itself as its parent/,
	)
	// Without parts, a file may leave its class out.
	const classless = {
		...without(without(kid, 'class'), 'parts'),
		rules: [{ classes: ['sf-chip'], properties: { opacity: { value: 1 } } }],
	}
	assert.match(await refusal(at, classless), /no `class`/)
	for (const json of [null, 'a theme', []]) assert.equal((await at.check(json)).state, 'refused')
})

test("a theme's author and parent are the installed theme's, both ways", async () => {
	const at = await site()
	await at.install(kid)
	await at.install(main)
	const next = { version: '1.0.1' }
	assert.match(
		await refusal(at, { ...kid, ...next, author: 'someone' }),
		/has no author, and this one is by someone/,
	)
	assert.match(
		await refusal(at, { ...without(root, 'author'), version: '99.0.0' }),
		/is by sitefreq, and this one has no author/,
	)
	assert.match(
		await refusal(at, { ...root, version: '99.0.0', author: 'someone' }),
		/is by sitefreq, and this one is by someone/,
	)
	assert.match(
		await refusal(at, { ...kid, ...next, parent: { id: main.id, versions: '^1.0.0' } }),
		/a theme built on another parent is a new theme/,
	)
	assert.match(
		await refusal(at, { ...without(kid, 'parent'), ...next }),
		/this one is built on no theme/,
	)
	assert.match(
		await refusal(at, { ...main, ...next, parent: kid.parent }),
		/is built on no theme, and this one/,
	)
})

test('a version rises by at least what changed since the newest release below it', async () => {
	const at = await site()
	await at.install({ ...main, version: '2.3.0' })
	const added = {
		...main,
		parts: { ...main.parts, ring: { label: 'Ring', type: '<length>' } },
	}
	const removed = { ...main, madeProperties: undefined, rules: kid.rules }
	assert.match(
		await refusal(at, { ...added, version: '2.3.1' }),
		/adds a part or made property.*2\.4\.0 or later/,
	)
	assert.match(
		await refusal(at, { ...removed, version: '2.9.0' }),
		/takes away or changes.*3\.0\.0 or later/,
	)
	// Older than the installed one: nothing below it to compare with.
	assert.equal((await at.check({ ...removed, version: '1.0.0' })).state, 'ready')
	// A release skipped, and a higher version than the change needs.
	for (const file of [
		{ ...added, version: '2.5.0' },
		{ ...main, version: '2.3.1', note: 'Changed.' },
		{ ...main, version: '3.0.0' },
		{ ...removed, version: '3.1.0' },
	])
		assert.equal((await at.check(file)).state, 'ready', file.version)
	// Between two installed: compared with the one below.
	await at.install({ ...added, version: '2.5.0' })
	assert.match(await refusal(at, { ...added, version: '2.3.9' }), /2\.4\.0 or later/)
	assert.match(await refusal(at, { ...main, version: '2.5.1' }), /2\.5\.0 had.*3\.0\.0 or later/)
})

test("a new release is taken where the installed one holds a value that can't be read", async () => {
	const at = await site()
	await at.install(main)
	await at.d1
		.prepare(
			`UPDATE theme_settings SET value = '{"broken":1}' WHERE part_id IS NOT NULL
			 AND release_id IN (SELECT id FROM theme_releases WHERE theme_id = ?)`,
		)
		.bind(main.id)
		.run()
	assert.equal((await at.check({ ...main, version: '1.0.1' })).state, 'ready')
})

test("a child needs a release of its parent in its range, by the parent's name where it has one", async () => {
	const at = await site()
	assert.equal(
		await refusal(at, { ...kid, parent: { id: root.id, versions: '^99.0.0' } }),
		'the theme: It works with Root ^99.0.0, and this site has no such version: update Root and publish that first',
	)
	assert.match(
		await refusal(at, { ...kid, parent: { id: main.id, versions: '^1.0.0' } }),
		new RegExp(`a theme this site hasn't got \\(its ID is ${main.id}\\)`),
	)
})

test("a child is checked against its parent's newest release in its range, on or off", async () => {
	const at = await site()
	const older = await at.install({ ...main, version: '1.0.0' })
	const added = {
		...main,
		parts: { ...main.parts, ring: { label: 'Ring', type: '<length>', default: px(1) } },
	}
	const newer = await at.install({ ...added, version: '1.1.0' })
	await at.install({ ...added, version: '2.0.0' })
	const on = await listEnabledThemes(at.db)
	await setEnabledThemes(at.db, {
		releaseIds: [...on.map(({ releaseId }) => releaseId), older.rows.releaseRows[0].id],
		modes: {},
	})
	at.asked.length = 0
	const child = {
		...kid,
		parent: { id: main.id, versions: '^1.0.0' },
		parentParts: { ring: { value: px(2) } },
	}
	assert.equal((await at.check(child)).state, 'ready')
	assert.deepEqual(at.asked, [newer.rows.releaseRows[0].id])
	assert.match(
		await refusal(at, { ...child, parentParts: { gone: { value: px(2) } } }),
		/^its value for its parent's part gone: /,
	)
})

test('themes are two levels deep, and a child has its own class', async () => {
	const at = await site()
	assert.match(
		await refusal(at, { ...kid, parent: { id: dark.id, versions: `^${dark.version}` } }),
		/built on Dark, which is itself built on another theme/,
	)
	assert.match(await refusal(at, { ...kid, class: root.class }), /is its parent's too/)
})

test("a parent whose class can't be read refuses its child, saying it's the parent's release", async () => {
	const at = await site()
	const { rows } = await at.install(main)
	await at.d1
		.prepare("UPDATE theme_releases SET activation_class = 'Not A Class' WHERE id = ?")
		.bind(rows.releaseRows[0].id)
		.run()
	assert.match(
		await refusal(at, { ...kid, parent: { id: main.id, versions: '^1.0.0' } }),
		/The installed release of its parent can't be built\. The main theme, Main, has no class that can be read/,
	)
})

test('what is broken refuses the file, every error of it; what is untidy installs, and is shown', async () => {
	const at = await site()
	await at.install(main)
	const child = { ...kid, parent: { id: main.id, versions: '^1.0.0' } }
	const shadow = { ...root.tokens['--sf-shadow-sm'] }
	assert.deepEqual(
		causes(
			await at.check({
				...child,
				tokens: { '--sf-shadow-sm': { value: [shadow.value, shadow.value] } },
				madeProperties: { 'word-spacing': { value: px(3) } },
				rules: [
					{
						classes: ['sf-chip'],
						makes: ['word-spacing'],
						properties: { opacity: { value: 'bold' } },
					},
				],
			}),
		).map((cause) => cause.replace(/(: [A-Z][^ ]* [^ ]*) .*/, '$1')),
		[
			"the token --sf-shadow-sm: It's several",
			'its formula for word-spacing: Main, a',
			'the rule for .sf-chip: its opacity: Its value',
		],
	)
	for (const [value, says] of [
		[{ token: '--sf-shadow-lg' }, /reads another token/],
		['none', /for no shadow, give it/],
	])
		assert.match(await refusal(at, { ...child, tokens: { '--sf-shadow-sm': { value } } }), says)
	assert.match(
		await refusal(at, {
			...kid,
			tokens: { '--sf-primary-4': { value: { token: '--sf-primary' } } },
		}),
		/^the token --sf-primary-4: It reads --sf-primary, which in Root reads it back/,
	)
	// Advice is an error too: a main theme's missing tokens leave its classes out.
	assert.match(
		await refusal(at, {
			...main,
			version: '1.0.1',
			tokens: without(main.tokens, '--sf-text-xl'),
		}),
		/sets no value for --sf-text-xl/,
	)
	const untidy = {
		...main,
		version: '1.1.0',
		parts: {
			...main.parts,
			twice: {
				label: 'Twice',
				type: '<length>',
				formula: { function: 'calc', args: [{ part: 'glow' }, '*', 2] },
			},
		},
		rules: [{ classes: ['sf-chip'], parts: { twice: { value: px(4) } } }],
	}
	const { warnings } = await at.install(untidy)
	assert.deepEqual(
		warnings.map(({ piece }) => piece),
		['its formula for word-spacing', 'the rule for .sf-chip: its part twice'],
	)
	// Its child may be what makes the property: that child installs, and the warning was only one.
	const joins = {
		...kid,
		parent: { id: main.id, versions: '^1.1.0' },
		rules: [{ classes: ['sf-badge'], makes: ['word-spacing'] }],
	}
	assert.deepEqual((await at.install(joins)).warnings, [])
})

test("a stranger's file is refused, never a crash, whatever its types and IDs", async () => {
	const at = await site()
	for (const type of ['<length>{200000}', '<length>{1,1000000000}'])
		assert.match(
			await refusal(at, {
				...kid,
				parts: { glow: { label: 'Glow', type, default: px(1) } },
			}),
			/^parts\.glow\.type: /,
		)
	// Another written form of an installed theme's ID isn't a way round its author.
	const id = '0000000a-0000-4000-8000-0000000000ab'
	await at.install({ ...kid, id })
	assert.match(await refusal(at, { ...kid, id: id.toUpperCase(), author: 'someone' }), /^id: /)
})

test('a theme that makes the stylesheet too large is refused, saying so', async () => {
	const at = await site()
	const words = Array.from({ length: 290 }, () => ({ text: 'x'.repeat(4000) }))
	assert.match(
		await refusal(at, {
			...kid,
			rules: [
				{
					classes: ['sf-chip'],
					decoration: 'before',
					properties: { content: { value: words } },
				},
			],
		}),
		/makes the stylesheet too large: at most 1000 KB/,
	)
})

test('after a lost answer the theme is found installed; a retry from the old version is refused, never written twice', async () => {
	const at = await site()
	const ready = await at.install(kid)
	assert.equal((await at.check(kid)).state, 'alreadyInstalled')
	const before = await at.stored()
	await assert.rejects(at.send(ready), { code: 'CONFLICT' })
	// From the version it's at now, by hand: the release's own key refuses it.
	await assert.rejects(at.send(ready, { madeFromVersion: before.version }))
	assert.deepEqual(await at.stored(), before)
})

test('a failure in the last insert leaves nothing, the design’s version included', async () => {
	const at = await site()
	const ready = await at.check({
		...kid,
		rules: [{ classes: ['sf-chip'], makes: ['background-color'] }],
	})
	assert.equal(ready.state, 'ready', JSON.stringify(ready))
	const before = await at.stored()
	ready.rows.parentMadeRows[0].property = 'no-such-property'
	await assert.rejects(at.send(ready))
	assert.deepEqual(await at.stored(), before)
})

test("D1 refusing a batch over its limits is said as the theme's size, and another failure isn't", async () => {
	const at = await site()
	const ready = await at.check(kid)
	const { batch } = at.d1
	for (const [says, message] of [
		['D1_ERROR: statement too long: SQLITE_TOOBIG', /too large to install/],
		['D1_ERROR: D1 DB exceeded its CPU time limit and was reset.', /too large to install/],
		['D1_ERROR: D1 DB is overloaded. Requests queued for too long.', /^(?!.*too large)/],
	]) {
		at.d1.batch = async () => {
			throw new Error(says)
		}
		await assert.rejects(at.send(ready), { message })
	}
	at.d1.batch = batch
	await at.send(ready)
})

test("a page from an older release, or someone who isn't an admin, can't install", async () => {
	const at = await site()
	const ready = await at.check(kid)
	await assert.rejects(at.send(ready, { stamp: 'older' }), /from an older release/)
	const visitor = await site({ roles: [] })
	await assert.rejects(
		visitor.calls.installTheme({
			rows: ready.rows,
			madeFromVersion: 1,
			savedFrom: TAB,
			stamp: BUILD,
		}),
		{ code: 'FORBIDDEN' },
	)
	await assert.rejects(visitor.calls.installState({ themeId: root.id }), { code: 'FORBIDDEN' })
	await assert.rejects(visitor.calls.releaseRows({ releaseIds: ['x'] }), { code: 'FORBIDDEN' })
})

test("rows sent with another release's id are stored under the new release", async () => {
	const at = await site()
	const [{ releaseId: rootRelease }] = await listEnabledThemes(at.db)
	const rootRows = () => at.calls.releaseRows({ releaseIds: [rootRelease] })
	const before = await rootRows()
	const ready = await at.check(kid)
	const { rows } = ready
	for (const row of [...rows.partRows, ...rows.ruleRows, ...rows.settingRows])
		row.releaseId = rootRelease
	rows.releaseRows[0].themeId = root.id
	await at.send(ready)
	assert.deepEqual(await rootRows(), before)
	const { theme } = await at.calls.installState({ themeId: kid.id })
	const read = await at.calls.releaseRows({ releaseIds: [theme.releases[0].id] })
	assert.deepEqual(
		[read.partRows.length, read.ruleRows.length, read.settingRows.length],
		[rows.partRows.length, rows.ruleRows.length, rows.settingRows.length],
	)
})

test('a request far larger than any theme is refused', async () => {
	const at = await site()
	const ready = await at.check(kid)
	ready.rows.releaseRows[0].note = 'x'.repeat(2_000_001)
	await assert.rejects(at.send(ready), /too large to install/)
})

// The page's check refuses these too: the server doesn't rely on it.
test("the server refuses a name or a part's label the file couldn't have", async () => {
	const at = await site()
	for (const change of [
		({ releaseRows }) => (releaseRows[0].name = 'Two\nlines'),
		({ releaseRows }) => (releaseRows[0].name = 'x'.repeat(65)),
		({ partRows }) => (partRows[0].label = ' Spaced '),
	]) {
		const ready = await at.check(kid)
		change(ready.rows)
		await assert.rejects(at.send(ready), { code: 'BAD_REQUEST' })
	}
	await at.send(await at.check(kid))
})

test('a theme stored without the checks is read as any other', async () => {
	const at = await site()
	const id = await storeFile(at.db, kid)
	assert.equal((await at.check(kid)).state, 'alreadyInstalled')
	assert.equal((await at.calls.releaseRows({ releaseIds: [id] })).releaseRows.length, 1)
})

test('a theme over what can be stored is refused by the check, before anything is sent', async () => {
	const at = await site()
	assert.match(
		await refusal(at, { ...main, note: 'x'.repeat(2_100_000) }),
		/too large to install: a theme is at most 2 MB/,
	)
})
