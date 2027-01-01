// From api/: pnpm test, which builds dist/ first. The build's pass (T-206): it keeps what it can
// still write and warns about the rest. A small theme built on Root is loaded into a database, and
// each case breaks one of its rows as a release that removed a name would leave them: the
// database's copy of the names keeps every name, so a row may name one the code no longer has.
import { TOKEN_DEFAULTS } from '@sitefreq/design-system/tokens'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { writeToken } from '../dist/domain/css/themeTokensCss.js'
import {
	NAME_KINDS,
	nameIssue,
	OUTCOME_OF_A_NAME_THE_RELEASE_HASNT,
} from '../dist/domain/releaseNames.js'
import { seed } from '../dist/domain/seed.js'
import { readSiteDesign } from '../dist/domain/siteDesign.js'
import { buildStylesheet } from '../dist/domain/stylesheetBuilder.js'
import {
	findingIssue,
	themeFile,
	themeTokenValue,
	tokenValueFindings,
} from '../dist/domain/themeFile.js'
import { setEnabledThemes } from '../dist/domain/themes.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { PLATFORM_VERSION } from '../dist/version.js'
import { dark, engines, root, storeFile } from './themeFiles.mjs'

const TRIAL = '00000000-0000-4000-8000-0000000000a1'
// Rows of a theme's release, in SQL, by the theme's ID.
const IN_THEME = 'release_id IN (SELECT id FROM theme_releases WHERE theme_id = ?)'
const KID = '00000000-0000-4000-8000-0000000000a2'
const px = (value) => ({ value, unit: 'px' })
const red = { colorSpace: 'srgb', components: [1, 0, 0], alpha: 1 }

// A theme on after Root, as small as the cases need, built on none, so its child is two levels
// deep, as themes are (T-185).
const trial = {
	engines,
	colorScheme: 'light',
	id: TRIAL,
	name: 'Trial',
	class: 'theme-trial',
	version: '1.0.0',
	tokens: {
		'--sf-text-xl': { value: { value: 2, unit: 'rem' } },
		'--sf-primary': { value: red },
	},
	parts: {
		glow: { label: 'Glow', type: '<length>', default: px(1) },
		twice: {
			label: 'Twice',
			type: '<length>',
			formula: { function: 'calc', args: [{ part: 'glow' }, '*', 2] },
		},
	},
	rules: [
		{
			classes: ['sf-chip'],
			properties: {
				opacity: { value: 0.5 },
				'caret-color': { value: red },
				'box-shadow': {
					value: [px(0), px(1), { token: '--sf-shadow-md', role: 'color' }],
				},
			},
		},
		{
			classes: ['sf-depth-1'],
			specParts: { '--sf-gap': { value: px(4) } },
			properties: { 'border-top-width': { value: { part: 'twice' } } },
		},
	],
}
// Its child, for what a child takes from its parent.
const kid = {
	engines,
	colorScheme: 'light',
	id: KID,
	name: 'Kid',
	class: 'theme-kid',
	version: '1.0.0',
	parent: { id: TRIAL, versions: '^1.0.0' },
	parentParts: { glow: { value: px(3) } },
	rules: [{ classes: ['sf-chip'], parentParts: { glow: { value: px(5) } } }],
}

async function site(trialFile = trial, kidFile = kid) {
	const d1 = createMemoryD1()
	const db = drizzle(d1)
	await seed(db)
	for (const file of [trialFile, kidFile]) await storeFile(db, themeFile.parse(file))
	const rows = async (query, ...binds) =>
		(
			await d1
				.prepare(query)
				.bind(...binds)
				.all()
		).results
	// The themes on, in order, by their IDs: each has one release.
	const enable = async (themeIds) => {
		const releases = await rows('SELECT id, theme_id FROM theme_releases')
		await setEnabledThemes(db, {
			releaseIds: themeIds.map(
				(themeId) => releases.find((release) => release.theme_id === themeId).id,
			),
			modes: {},
		})
	}
	await enable([root.id, dark.id, TRIAL, KID])
	const run = (query, ...binds) =>
		d1
			.prepare(query)
			.bind(...binds)
			.run()
	// A rule of a theme by the one class it styles, and one of its settings.
	const ruleOf = async (themeId, className) =>
		(
			await rows(
				`SELECT theme_rules.id FROM theme_rules JOIN theme_rule_classes
				 ON theme_rule_classes.rule_id = theme_rules.id
				 WHERE theme_rules.${IN_THEME} AND class_name = ?`,
				themeId,
				className,
			)
		)[0].id
	const settingOf = async (where, ...binds) =>
		(await rows(`SELECT id, value FROM theme_settings WHERE ${where}`, ...binds))[0]
	return { db, rows, run, enable, ruleOf, settingOf }
}

const build = async (db) => buildStylesheet(await readSiteDesign(db))
// What the build warned about, for one theme, a piece at a time.
const foundFor = (built, themeId = TRIAL) =>
	built.warnings.list
		.filter((warning) => warning.themeId === themeId)
		.flatMap(({ pieces, outcome, cause }) => pieces.map((piece) => ({ piece, outcome, cause })))
const hasNo = (kind, name) => `This release of Sitefreq has no ${kind} ${name}`
// A value that doesn't fit what it's set for by CSS's own definitions: a property, or something
// holding a type.
const doesntFit = (property, when = '') =>
	`Its value doesn't fit ${property} by CSS's own definitions${when}, so a browser drops it`
const doesntFitType = (what, type, { subject = 'Its value' } = {}) =>
	`${subject} doesn't fit ${what} (${type}) by CSS's own definitions, so a browser drops what reads it`

test('Root, Dark, another theme and its child build with nothing to warn about', async () => {
	const { db } = await site()
	const built = await build(db)
	assert.deepEqual(built.warnings, { list: [], more: 0 })
	assert.match(built.css, /@scope \(\.theme-trial\) to \(\.theme-root\)/)
})

// ─── Each kind of name this release hasn't ───────────────────────────────
// Each case breaks one row to name what this release hasn't, then says the piece it names, the
// cause, and what the stylesheet shows of it whether it's kept or left out.

const KIND_CASES = {
	class: {
		outcome: 'leftOut',
		async breakIt({ run, ruleOf }) {
			await run(`INSERT INTO class_vocabulary (name) VALUES ('sf-gone')`)
			await run(
				`UPDATE theme_rule_classes SET class_name = 'sf-gone' WHERE rule_id = ?`,
				await ruleOf(TRIAL, 'sf-chip'),
			)
		},
		piece: 'the rule for .sf-gone',
		cause: hasNo('class', 'sf-gone'),
		shows: /\.sf-gone/,
	},
	token: {
		outcome: 'leftOut',
		async breakIt({ run }) {
			await run(`INSERT INTO design_tokens (name) VALUES ('--sf-gone')`)
			await run(
				`UPDATE theme_settings SET token_name = '--sf-gone' WHERE ${IN_THEME} AND token_name = '--sf-text-xl'`,
				TRIAL,
			)
		},
		piece: 'the token --sf-gone',
		cause: hasNo('token', '--sf-gone'),
		shows: /--sf-gone/,
	},
	specPart: {
		outcome: 'leftOut',
		async breakIt({ run, ruleOf }) {
			await run(`INSERT INTO spec_parts (name) VALUES ('--sf-gone')`)
			await run(
				`UPDATE theme_settings SET spec_part = '--sf-gone' WHERE rule_id = ? AND spec_part IS NOT NULL`,
				await ruleOf(TRIAL, 'sf-depth-1'),
			)
		},
		piece: 'the rule for .sf-depth-1: its spec part --sf-gone',
		cause: hasNo("spec's part", '--sf-gone'),
		shows: /--sf-gone/,
	},
	decoration: {
		outcome: 'leftOut',
		async breakIt({ run, ruleOf }) {
			await run(
				`UPDATE theme_rules SET decoration = 'marker' WHERE id = ?`,
				await ruleOf(TRIAL, 'sf-chip'),
			)
		},
		piece: 'the rule for .sf-chip::marker',
		cause: hasNo('decoration', 'marker'),
		shows: /::marker/,
	},
	compositePart: {
		outcome: 'leftOut',
		async breakIt({ run, ruleOf, settingOf }) {
			const setting = await settingOf(
				`rule_id = ? AND property = 'box-shadow'`,
				await ruleOf(TRIAL, 'sf-chip'),
			)
			await run(
				`UPDATE theme_settings SET value = ? WHERE id = ?`,
				setting.value.replace('"color"', '"glow"'),
				setting.id,
			)
		},
		piece: 'the rule for .sf-chip: its box-shadow',
		cause: `${hasNo("composite token's part", 'shadow.glow')}: --sf-shadow-md's pieces are color, offsetX, offsetY, blur, spread, inset`,
		shows: /--sf-shadow-md-glow/,
	},
	property: {
		outcome: 'kept',
		async breakIt({ run, ruleOf }) {
			await run(`INSERT INTO css_properties (name) VALUES ('gone')`)
			await run(
				`UPDATE theme_settings SET property = 'gone' WHERE rule_id = ? AND property = 'opacity'`,
				await ruleOf(TRIAL, 'sf-chip'),
			)
		},
		piece: 'the rule for .sf-chip: its gone',
		cause: hasNo('property', 'gone'),
		shows: /gone: 0\.5;/,
	},
	element: {
		outcome: 'kept',
		async breakIt({ run, ruleOf }) {
			await run(`INSERT INTO theme_elements (name) VALUES ('blink')`)
			await run(
				`UPDATE theme_rules SET element = 'blink' WHERE id = ?`,
				await ruleOf(TRIAL, 'sf-chip'),
			)
		},
		piece: 'the rule for blink.sf-chip',
		cause: hasNo('element', 'blink'),
		shows: /blink\.sf-chip/,
	},
	unit: {
		outcome: 'kept',
		async breakIt({ run, settingOf }) {
			const setting = await settingOf(`${IN_THEME} AND token_name = '--sf-text-xl'`, TRIAL)
			await run(
				`UPDATE theme_settings SET value = ? WHERE id = ?`,
				setting.value.replace('"rem"', '"furlong"'),
				setting.id,
			)
		},
		piece: 'the token --sf-text-xl',
		cause: hasNo('unit', 'furlong'),
		shows: /--sf-text-xl: 2furlong;/,
	},
	colourSpace: {
		outcome: 'kept',
		async breakIt({ run, ruleOf, settingOf }) {
			const setting = await settingOf(
				`rule_id = ? AND property = 'caret-color'`,
				await ruleOf(TRIAL, 'sf-chip'),
			)
			await run(
				`UPDATE theme_settings SET value = ? WHERE id = ?`,
				setting.value.replace('"srgb"', '"cmyk"'),
				setting.id,
			)
		},
		piece: 'the rule for .sf-chip: its caret-color',
		cause: hasNo('colour space', 'cmyk'),
		shows: /color: color\(cmyk 1 0 0\);/,
	},
	function: {
		outcome: 'kept',
		async breakIt({ run, settingOf }) {
			const setting = await settingOf(
				`${IN_THEME} AND rule_id IS NULL AND value LIKE '%calc%'`,
				TRIAL,
			)
			await run(
				`UPDATE theme_settings SET value = ? WHERE id = ?`,
				setting.value.replace('"calc"', '"gone"'),
				setting.id,
			)
		},
		piece: "the part twice's formula (1 rule reads it)",
		cause: hasNo('function', 'gone'),
		shows: /--sfp-theme-trial_twice: gone\(var\(--sfp-theme-trial_glow, /,
	},
	codeScheme: {
		outcome: 'leftOut',
		async breakIt({ run }) {
			await run(`UPDATE theme_releases SET code_colors = 'gone' WHERE theme_id = ?`, TRIAL)
		},
		piece: 'its code colours',
		cause: hasNo('code colours', 'gone'),
		shows: /gone/,
	},
	partType: {
		outcome: 'kept',
		async breakIt({ run }) {
			await run(
				`UPDATE parts SET value_type = '<gone>' WHERE ${IN_THEME} AND name = 'glow'`,
				TRIAL,
			)
		},
		// Read by the rule reading twice, whose formula reads it.
		piece: 'the part glow (1 rule reads it)',
		cause: hasNo('type for a part', '<gone>'),
		// Never written, so only the part shows.
		shows: /@property --sfp-theme-trial_glow /,
	},
}

test('every kind of name has its case here, and the outcome agreed for it in the table', () => {
	assert.deepEqual(Object.keys(KIND_CASES).toSorted(), [...NAME_KINDS].toSorted())
	assert.deepEqual(
		OUTCOME_OF_A_NAME_THE_RELEASE_HASNT,
		Object.fromEntries(
			Object.entries(KIND_CASES).map(([kind, { outcome }]) => [kind, outcome]),
		),
	)
})

for (const [kind, { outcome, breakIt, piece, cause, shows }] of Object.entries(KIND_CASES)) {
	test(`a ${kind} this release hasn't: ${outcome === 'kept' ? 'kept as stored' : 'left out'}, with a warning`, async () => {
		const at = await site()
		await breakIt(at)
		const built = await build(at.db)
		assert.deepEqual(foundFor(built), [{ piece, outcome, cause }])
		if (outcome === 'kept') assert.match(built.css, shows)
		else assert.doesNotMatch(built.css, shows)
	})
}

// ─── Code's colours ──────────────────────────────────────────────────────

test('code has the scheme its theme names, and a main theme with none the usual one', async () => {
	const at = await site()
	const backgrounds = async () =>
		[...(await build(at.db)).css.matchAll(/--code-base00: ([^;]+);/g)].map(([, value]) => value)
	const [light, moon] = ['#faf4ed', '#232136']
	assert.deepEqual(await backgrounds(), [light, moon])
	await at.run(`UPDATE theme_releases SET code_colors = 'nord' WHERE theme_id = ?`, TRIAL)
	assert.deepEqual(await backgrounds(), [light, moon, '#2e3440'])
	// An older Root, from before themes named one, under a Dark that does.
	await at.run('UPDATE theme_releases SET code_colors = NULL WHERE theme_id = ?', root.id)
	assert.deepEqual(await backgrounds(), [light, moon, '#2e3440'])
	await at.run(`UPDATE theme_releases SET code_colors = 'gone' WHERE theme_id = ?`, root.id)
	assert.deepEqual(await backgrounds(), [light, moon, '#2e3440'])
})

// ─── What's never written, and what goes with what ───────────────────────

test('what would load from elsewhere is never written', async () => {
	const { db, run, ruleOf, settingOf } = await site()
	const setting = await settingOf(
		`rule_id = ? AND property = 'opacity'`,
		await ruleOf(TRIAL, 'sf-chip'),
	)
	await run(
		`UPDATE theme_settings SET value = ? WHERE id = ?`,
		JSON.stringify({ function: 'URL', args: [{ text: 'https://elsewhere.example/a.png' }] }),
		setting.id,
	)
	const built = await build(db)
	assert.deepEqual(foundFor(built), [
		{
			piece: 'the rule for .sf-chip: its opacity',
			outcome: 'neverWritten',
			cause: 'A theme loads nothing from elsewhere: URL()',
		},
	])
	assert.doesNotMatch(built.css, /elsewhere\.example/i)
})

test('a read in image-set() is never written, as its text could be an address', async () => {
	const { db, run, ruleOf, settingOf } = await site()
	// The setting reading the part twice, its read put inside image-set().
	const setting = await settingOf(
		`rule_id = ? AND property = 'border-top-width'`,
		await ruleOf(TRIAL, 'sf-depth-1'),
	)
	await run(
		`UPDATE theme_settings SET property = 'background-image', value = ? WHERE id = ?`,
		JSON.stringify({ function: 'image-set', args: [JSON.parse(setting.value)] }),
		setting.id,
	)
	const built = await build(db)
	assert.deepEqual(foundFor(built), [
		{
			piece: 'the rule for .sf-depth-1: its background-image',
			outcome: 'neverWritten',
			cause: 'A theme loads nothing from elsewhere: a read in image-set(), which could hold an address',
		},
	])
	assert.doesNotMatch(built.css, /image-set/)
})

test("a theme whose class can't be read is left out with its children, in one warning", async () => {
	const { db, run } = await site()
	await run(
		`UPDATE theme_releases SET activation_class = 'Not a class!' WHERE theme_id = ?`,
		TRIAL,
	)
	const built = await build(db)
	assert.deepEqual(foundFor(built), [
		{
			piece: 'the theme',
			outcome: 'leftOut',
			cause: "Its class can't be read. Its children are left out with it: Kid",
		},
	])
	assert.deepEqual(foundFor(built, KID), [])
	assert.doesNotMatch(built.css, /theme-trial|theme-kid|Not a class/)
})

test("the main theme's class can't be read: the build stops", async () => {
	const { db, run } = await site()
	await run(`UPDATE theme_releases SET activation_class = NULL WHERE theme_id = ?`, root.id)
	await assert.rejects(build(db), { name: 'BuildStop', kind: 'mainThemeDamaged' })
})

test('a formula that is never written takes its part, and what reads the part, with it', async () => {
	const { db, run, settingOf } = await site()
	const setting = await settingOf(
		`${IN_THEME} AND rule_id IS NULL AND value LIKE '%calc%'`,
		TRIAL,
	)
	await run(
		`UPDATE theme_settings SET value = ? WHERE id = ?`,
		JSON.stringify({ function: 'url', args: [{ text: 'a.png' }] }),
		setting.id,
	)
	const built = await build(db)
	assert.deepEqual(foundFor(built), [
		{
			piece: "the part twice's formula (1 rule reads it)",
			outcome: 'neverWritten',
			cause: 'A theme loads nothing from elsewhere: url(), so the part is left out',
		},
		{
			piece: 'the rule for .sf-depth-1: its border-top-width',
			outcome: 'leftOut',
			cause: 'It reads its part twice, which is left out',
		},
	])
	assert.doesNotMatch(built.css, /theme-trial_twice/)
	// The rule keeps what it can still write.
	assert.match(built.css, /--sf-gap: 4px;/)
})

test('of two rules for the same elements, the later is left out', async () => {
	const { db, run, rows, ruleOf } = await site()
	const id = await ruleOf(TRIAL, 'sf-chip')
	const copy = '00000000-0000-4000-8000-0000000000c1'
	const [rule] = await rows('SELECT * FROM theme_rules WHERE id = ?', id)
	await run(
		`INSERT INTO theme_rules (id, release_id, keyboard_focus, shape_key) VALUES (?, ?, 0, ?)`,
		copy,
		rule.release_id,
		`${rule.shape_key}~`,
	)
	await run(
		`INSERT INTO theme_rule_classes (rule_id, worn_by, class_name) VALUES (?, 'styled', 'sf-chip')`,
		copy,
	)
	await run(
		`INSERT INTO theme_settings (id, release_id, rule_id, property, value) VALUES (?, ?, ?, 'opacity', '0.75')`,
		'00000000-0000-4000-8000-0000000000c2',
		rule.release_id,
		copy,
	)
	const built = await build(db)
	assert.deepEqual(foundFor(built), [
		{
			piece: 'the rule for .sf-chip',
			outcome: 'leftOut',
			cause: 'An earlier rule of the theme styles the same elements',
		},
	])
	assert.doesNotMatch(built.css, /opacity: 0\.75/)
})

test('a rule left with nothing to write is left out', async () => {
	const { db, run, ruleOf } = await site()
	await run(
		`UPDATE theme_settings SET value = '{"nonsense":1}' WHERE rule_id = ?`,
		await ruleOf(TRIAL, 'sf-chip'),
	)
	const found = foundFor(await build(db))
	assert.deepEqual(found.at(-1), {
		piece: 'the rule for .sf-chip',
		outcome: 'leftOut',
		cause: 'Nothing of it is left to write',
	})
	assert.equal(found.length, 4)
})

test("a child's value for a part its parent hasn't is left out", async () => {
	const { db, run, rows } = await site()
	// Root's part, which the kid's parent, Trial, hasn't.
	const [rootPart] = await rows(`SELECT id, name FROM parts WHERE ${IN_THEME} LIMIT 1`, root.id)
	await run(
		`UPDATE theme_settings SET parent_part = ? WHERE ${IN_THEME} AND rule_id IS NULL`,
		rootPart.name,
		KID,
	)
	const built = await build(db)
	assert.deepEqual(foundFor(built, KID), [
		{
			piece: `its value for its parent's part ${rootPart.name}`,
			outcome: 'leftOut',
			cause: `It reads its parent's part ${rootPart.name}, which Trial hasn't`,
		},
	])
})

test('a colour token in another form is left out', async () => {
	const { db, run, settingOf } = await site()
	const setting = await settingOf(`${IN_THEME} AND token_name = '--sf-primary'`, TRIAL)
	await run(
		`UPDATE theme_settings SET value = ? WHERE id = ?`,
		JSON.stringify({ ...red, alpha: 0.5 }),
		setting.id,
	)
	const built = await build(db)
	assert.deepEqual(foundFor(built), [
		{
			piece: 'the token --sf-primary',
			outcome: 'leftOut',
			cause: 'A colour token holds an sRGB colour at full alpha or another colour token, until whole colours come',
		},
	])
})

test("a theme-wide value left out leaves no fallback in its parent's rules", async () => {
	const { db, run } = await site()
	const fallback = /--sfp-theme-root_tint-base-color--theme-wide/
	assert.match((await build(db)).css, fallback)
	await run(
		`UPDATE theme_settings SET value = '{"nonsense":1}' WHERE ${IN_THEME} AND parent_part = 'tint-base-color'`,
		dark.id,
	)
	const built = await build(db)
	assert.deepEqual(
		foundFor(built, dark.id).map(({ piece, outcome }) => ({ piece, outcome })),
		[{ piece: "its value for its parent's part tint-base-color", outcome: 'leftOut' }],
	)
	assert.doesNotMatch(built.css, fallback)
})

test("a theme made on a newer Sitefreq gets the advice after a rollback, and nothing's left out", async () => {
	const { db, run } = await site()
	await run(`UPDATE theme_releases SET sitefreq_range = '>=9.0.0' WHERE theme_id = ?`, TRIAL)
	const built = await build(db)
	assert.deepEqual(foundFor(built), [
		{
			piece: 'the theme',
			outcome: 'advice',
			cause: `It was made on Sitefreq 9.0.0, newer than this one (${PLATFORM_VERSION}): update Sitefreq again, or switch to an older release of the theme`,
		},
	])
})

test('a stylesheet over the most that is stored stops the build', async () => {
	const { db, run, ruleOf } = await site()
	await run(
		`UPDATE theme_settings SET property = 'content', value = ? WHERE rule_id = ? AND property = 'opacity'`,
		JSON.stringify({ text: 'a'.repeat(1_000_000) }),
		await ruleOf(TRIAL, 'sf-chip'),
	)
	await assert.rejects(build(db), {
		name: 'BuildStop',
		kind: 'tooLarge',
		message: /at most 1000 KB is stored: turn some themes off/,
	})
})

// ─── Token defaults ──────────────────────────────────────────────────────

// What's wrong with a token's default, as the build would find it in a theme's token: its shape, an
// issue of any kind its walk finds, or a value the token can't hold.
function defaultProblems(name, value) {
	const parsed = themeTokenValue.safeParse(value)
	if (!parsed.success) return [parsed.error.message]
	const named = nameIssue('token', name)
	const problems = named ? [named.message] : []
	for (const finding of tokenValueFindings(parsed.data)) {
		const issue = findingIssue(finding)
		if (issue) problems.push(issue.message)
	}
	try {
		writeToken(name, parsed.data)
	} catch (error) {
		problems.push(error.message)
	}
	return problems
}

test("each of the spec's token defaults would give no warning as a theme's token", () => {
	for (const [name, value] of Object.entries(TOKEN_DEFAULTS))
		assert.deepEqual(defaultProblems(name, value), [], name)
	// The check itself, while the spec has few defaults.
	assert.deepEqual(defaultProblems('--sf-spacing-xl', { value: 3, unit: 'rem' }), [])
	assert.deepEqual(defaultProblems('--sf-primary', red), [])
	assert.deepEqual(defaultProblems('--sf-gone', red), [hasNo('token', '--sf-gone')])
	assert.deepEqual(defaultProblems('--sf-spacing-xl', { value: 3, unit: 'furlong' }), [
		hasNo('unit', 'furlong'),
	])
	assert.deepEqual(defaultProblems('--sf-primary', { ...red, alpha: 0.5 }), [
		'A colour token holds an sRGB colour at full alpha or another colour token, until whole colours come',
	])
})

test("a token's default fills a main theme that doesn't set it, or whose value is left out, and never the theme itself", async () => {
	const tokenDefaults = { ...TOKEN_DEFAULTS, '--sf-spacing-xl': { value: 3, unit: 'rem' } }
	const { db, run, rows } = await site()
	const withDefault = async () => buildStylesheet(await readSiteDesign(db), { tokenDefaults })
	// Root sets it: its own value stands.
	const own = (await withDefault()).enabledTokens.find(({ name }) => name === '--sf-spacing-xl')
	assert.notEqual(own.value, '3rem')
	// Its value left out: the default.
	await run(
		`UPDATE theme_settings SET value = '{"nonsense":1}' WHERE ${IN_THEME} AND token_name = '--sf-spacing-xl'`,
		root.id,
	)
	const leftOut = await withDefault()
	assert.equal(leftOut.enabledTokens.find(({ name }) => name === '--sf-spacing-xl').value, '3rem')
	// Not set at all: the default, its classes and the editor's option.
	await run(
		`DELETE FROM theme_settings WHERE ${IN_THEME} AND token_name = '--sf-spacing-xl'`,
		root.id,
	)
	assert.doesNotMatch((await build(db)).css, /\.sf-gap-xl \{/)
	const unset = await withDefault()
	assert.equal(unset.enabledTokens.find(({ name }) => name === '--sf-spacing-xl').value, '3rem')
	assert.match(unset.css, /\.sf-gap-xl \{ --sf-gap: var\(--sf-spacing-xl\); \}/)
	const main = unset.css.slice(
		unset.css.indexOf('@scope (:root, .theme-root) {\n\t:where(:scope'),
	)
	assert.match(main.slice(0, main.indexOf('\n}')), /--sf-spacing-xl: 3rem;/)
	// What's stored, and so what opening the theme shows, is the theme's own.
	assert.deepEqual(
		await rows(
			`SELECT id FROM theme_settings WHERE ${IN_THEME} AND token_name = '--sf-spacing-xl'`,
			root.id,
		),
		[],
	)
})

test('a main theme that leaves a token with no default unset, or its value out, is advised, naming it', async () => {
	const { db, run } = await site()
	const unsetAdvice = (names) => ({
		piece: 'the theme',
		outcome: 'advice',
		cause: `As the main theme, it sets no value for ${names.join(', ')}, with no default, so what reads ${names.length === 1 ? 'it' : 'them'} has no value, and any class made from ${names.length === 1 ? 'it' : 'them'} is missing`,
	})
	await run(
		`DELETE FROM theme_settings WHERE ${IN_THEME} AND token_name = '--sf-spacing-xl'`,
		root.id,
	)
	assert.deepEqual(foundFor(await build(db), root.id), [unsetAdvice(['--sf-spacing-xl'])])
	// A default fills it: nothing to advise.
	const tokenDefaults = { ...TOKEN_DEFAULTS, '--sf-spacing-xl': { value: 3, unit: 'rem' } }
	const filled = buildStylesheet(await readSiteDesign(db), { tokenDefaults })
	assert.deepEqual(foundFor(filled, root.id), [])
	// A value left out counts as unset.
	await run(
		`UPDATE theme_settings SET value = '{"nonsense":1}' WHERE ${IN_THEME} AND token_name = '--sf-spacing-lg'`,
		root.id,
	)
	assert.deepEqual(
		foundFor(await build(db), root.id).filter(({ outcome }) => outcome === 'advice'),
		[unsetAdvice(['--sf-spacing-lg', '--sf-spacing-xl'])],
	)
	// Past three, the rest are counted, so the warning fits its length.
	await run(`DELETE FROM theme_settings WHERE ${IN_THEME} AND token_name IS NOT NULL`, root.id)
	const [advice] = foundFor(await build(db), root.id).filter(
		({ outcome }) => outcome === 'advice',
	)
	assert.match(
		advice.cause,
		/^As the main theme, it sets no value for --sf-[^,]+, --sf-[^,]+, --sf-[^,]+ and \d+ more tokens, with no default/,
	)
	assert.match(advice.cause, /and any class made from them is missing$/)
})

// ─── Where a property may be set ─────────────────────────────────────────
// What places a box, only on the theme's own ::before and ::after; what arranges and sizes a box's
// own content, only on a box that holds no blocks, or on a decoration (T-185's Properties). Set
// elsewhere, it's kept with a warning, as Sitefreq can still write it (T-206).

const decorationsOnly = (property) =>
	`A theme may set ${property} only on its own decorations (::before and ::after), as it places a box, and where boxes sit is the page's layout`
const noBlocksOnly = (property) =>
	`A theme may set ${property} only on a box that holds no blocks, or on a decoration, as it arranges or sizes a box's content: nothing in this rule's element or classes says its box holds no blocks, and arranging an author's blocks is the page's layout`

test('a property set where a theme may not set it is kept, with a warning saying where it may', async () => {
	const flex = { display: { value: 'flex' } }
	const { db } = await site({
		...trial,
		madeProperties: { 'margin-top': { value: px(2) } },
		rules: [
			...trial.rules,
			// Placing: only on ::before and ::after, never on a box or a field's hint text.
			{ classes: ['sf-depth-2'], properties: { 'margin-bottom': { value: px(4) } } },
			{
				element: 'input',
				classes: ['sf'],
				decoration: 'placeholder',
				properties: { position: { value: 'relative' } },
			},
			{
				classes: ['sf-depth-2'],
				decoration: 'before',
				properties: { top: { value: px(0) } },
			},
			{ classes: ['sf-size-lg'], makes: ['margin-top'] },
			// Arranging its own content: a box that may hold blocks, whatever its relation's classes
			// say of the other box.
			{ classes: ['sf-depth-3'], properties: flex },
			{ classes: ['sf-depth-1'], hasChild: ['sf-chip'], properties: flex },
			// A box that holds none, by its marker or its element (`sf` says what its element
			// says), and a decoration.
			{ classes: ['sf-chip', 'sf-on-selected'], properties: flex },
			{ element: 'p', classes: ['sf'], properties: flex },
			{ element: 'button', classes: ['sf-loudness-3'], properties: flex },
			{ element: 'li', classes: ['sf-badge'], properties: flex },
			{ classes: ['sf-depth-3'], decoration: 'after', properties: flex },
		],
	})
	const built = await build(db)
	const byPiece = (a, b) => a.piece.localeCompare(b.piece)
	assert.deepEqual(
		foundFor(built).toSorted(byPiece),
		[
			{
				piece: 'the rule for .sf-depth-2: its margin-bottom',
				outcome: 'kept',
				cause: decorationsOnly('margin-bottom'),
			},
			{
				piece: 'the rule for input.sf::placeholder: its position',
				outcome: 'kept',
				cause: decorationsOnly('position'),
			},
			{
				piece: 'the rule for .sf-size-lg: making margin-top',
				outcome: 'kept',
				cause: decorationsOnly('margin-top'),
			},
			{
				piece: 'the rule for .sf-depth-3: its display',
				outcome: 'kept',
				cause: noBlocksOnly('display'),
			},
			{
				piece: 'the rule for .sf-depth-1 with a child .sf-chip: its display',
				outcome: 'kept',
				cause: noBlocksOnly('display'),
			},
		].toSorted(byPiece),
	)
	assert.match(built.css, /margin-bottom: 4px;/)
	assert.match(built.css, /margin-top: 2px;/)
})

// ─── Made from parts or set plainly, never both ──────────────────────────
// Per longhand, a group's logical and physical names as one; per decoration; within a theme, on the
// plain setting, and between a theme and its parent, on the child's piece (T-185's Parts). Kept with
// a warning, as Sitefreq can still write both (T-206).

const neverBoth = (who, does, why = '') =>
	`${who} ${does}, and a property is made from parts or set plainly, never both${why}`
const countAsOne = (a, b) => ` (${a} and ${b} count as one: a logical and a physical side)`

test('a property made from parts and set plainly on one target is kept, with a warning on one piece', async () => {
	const { db } = await site(
		{
			...trial,
			madeProperties: {
				'corner-top-left-shape': { value: 'bevel' },
				'text-align': { value: 'center' },
				'overflow-block': { value: 'hidden' },
				'word-spacing': { value: px(1) },
			},
			rules: [
				...trial.rules,
				{ classes: ['sf-size-sm'], makes: ['corner-top-left-shape', 'text-align'] },
				{ classes: ['sf-size-xs'], makes: ['text-align'] },
				// The same longhand, or one a shorthand sets; two physical sides never clash.
				{
					classes: ['sf-size-lg'],
					properties: {
						'corner-top-left-shape': { value: 'notch' },
						'corner-top-right-shape': { value: 'notch' },
						'text-align-last': { value: 'justify' },
						'border-right-color': { value: red },
					},
				},
				// Within one rule: a logical and a physical name of a group; the same name is the
				// rule's own clash.
				{
					classes: ['sf-chip', 'sf-size-md'],
					properties: { 'overflow-x': { value: 'clip' } },
					makes: ['overflow-block'],
				},
				{
					classes: ['sf-badge'],
					properties: { 'word-spacing': { value: px(2) } },
					makes: ['word-spacing'],
				},
				// Another target.
				{
					classes: ['sf-size-lg'],
					decoration: 'after',
					properties: { 'corner-top-left-shape': { value: 'notch' } },
				},
			],
		},
		{
			...kid,
			madeProperties: { 'border-inline-end-color': { value: red } },
			rules: [
				...kid.rules,
				{ classes: ['sf-size-sm'], properties: { 'text-align': { value: 'end' } } },
				{ classes: ['sf-depth-2'], makes: ['border-inline-end-color'] },
			],
		},
	)
	const built = await build(db)
	const byPiece = (a, b) => a.piece.localeCompare(b.piece)
	assert.deepEqual(
		foundFor(built).toSorted(byPiece),
		[
			{
				piece: 'the rule for .sf-size-lg: its corner-top-left-shape',
				outcome: 'kept',
				cause: neverBoth(
					'The rule for .sf-size-sm',
					'makes corner-top-left-shape from parts',
				),
			},
			{
				piece: 'the rule for .sf-size-lg: its text-align-last',
				outcome: 'kept',
				cause: neverBoth(
					'The rule for .sf-size-sm and 1 other rule',
					'make text-align from parts',
					' (text-align sets text-align-last)',
				),
			},
			{
				piece: 'the rule for .sf-chip.sf-size-md: its overflow-x',
				outcome: 'kept',
				cause: neverBoth(
					'This rule',
					'makes overflow-block from parts',
					countAsOne('overflow-x', 'overflow-block'),
				),
			},
			{
				piece: 'the rule for .sf-badge: making word-spacing',
				outcome: 'leftOut',
				cause: 'Another setting of the rule already sets what it sets, to something else',
			},
		].toSorted(byPiece),
	)
	// A child's conflict warns on the child, never on its parent.
	assert.deepEqual(foundFor(built, KID).toSorted(byPiece), [
		{
			piece: 'the rule for .sf-depth-2: making border-inline-end-color',
			outcome: 'kept',
			cause: neverBoth(
				'The rule for .sf-size-lg in Trial',
				'sets border-right-color plainly',
				countAsOne('border-inline-end-color', 'border-right-color'),
			),
		},
		{
			piece: 'the rule for .sf-size-sm: its text-align',
			outcome: 'kept',
			cause: neverBoth(
				'The rule for .sf-size-sm in Trial and 1 other rule',
				'make text-align from parts',
			),
		},
	])
	assert.deepEqual(foundFor(built, root.id), [])
	assert.match(built.css, /text-align-last: justify;/)
	assert.match(built.css, /text-align: center;/)
})

test("two children of one parent don't meet: one making a property and the other setting it plainly warns of nothing", async () => {
	const { db, enable } = await site(trial, {
		...kid,
		madeProperties: { 'word-spacing': { value: px(1) } },
		rules: [...kid.rules, { classes: ['sf-size-sm'], makes: ['word-spacing'] }],
	})
	const sibling = '00000000-0000-4000-8000-0000000000a4'
	await storeFile(
		db,
		themeFile.parse({
			engines,
			colorScheme: 'light',
			id: sibling,
			name: 'Sibling',
			class: 'theme-sibling',
			version: '1.0.0',
			parent: { id: TRIAL, versions: '^1.0.0' },
			rules: [{ classes: ['sf-size-sm'], properties: { 'word-spacing': { value: px(2) } } }],
		}),
	)
	await enable([root.id, dark.id, TRIAL, KID, sibling])
	const built = await build(db)
	assert.deepEqual(built.warnings, { list: [], more: 0 })
	assert.match(built.css, /@scope \(\.theme-sibling\)[^@]*word-spacing: 2px/)
})

// ─── A value fits what it's set for ──────────────────────────────────────
// By CSS's own definitions: a property's grammar, or the type of the part, spec part or token it's
// set for, each read in it written as a sample of its type, each decision varied one at a time
// (T-216's Values). Kept with a warning, as Sitefreq can still write it (T-206).

test("a value that doesn't fit what it's set for is kept, with a warning saying what it doesn't fit", async () => {
	const shadow = { color: red, offsetX: px(0), offsetY: px(1), blur: px(2), spread: px(0) }
	const { db } = await site(
		{
			...trial,
			tokens: {
				...trial.tokens,
				'--sf-text-base': { value: 'bold' },
				'--sf-shadow-sm': { value: { ...shadow, offsetX: red } },
				// A font list fits a text token, and a number token fits a font weight.
				'--sf-font-2': { value: [{ text: 'Lora' }, ',', 'serif'] },
				'--sf-weight-3': { value: 600 },
			},
			parts: {
				...trial.parts,
				tint: { label: 'Tint', type: '<color> | none', default: red },
				nc: { label: 'No colour', type: 'none | <color>', default: red },
				pad: { label: 'Pad', type: '<length>?', default: px(1) },
				fonts: {
					label: 'Fonts',
					type: "<'font-family'>#",
					default: [{ text: 'Lora' }, ',', 'serif'],
				},
				wide: { label: 'Wide', type: '<length>', default: 'bold' },
			},
			madeProperties: { 'word-spacing': { value: red } },
			rules: [
				...trial.rules,
				// Fits as red, not as none.
				{
					classes: ['sf-depth-2'],
					properties: { 'text-decoration-color': { value: { part: 'tint' } } },
				},
				{
					classes: ['sf-depth-3'],
					properties: {
						'font-family': { value: { part: 'fonts' } },
						'font-weight': { value: { token: '--sf-weight-3' } },
					},
				},
				// Fits as red, not as none, its first reading.
				{ classes: ['sf-size-xs'], properties: { color: { value: { part: 'nc' } } } },
				// Fits in no reading: the warning names the one tried first.
				{
					classes: ['sf-badge'],
					properties: { 'background-color': { value: [{ part: 'nc' }, 'bold'] } },
				},
				// A part's value is never empty, so it fits as a length.
				{
					classes: ['sf-loudness-3'],
					properties: { 'padding-top': { value: { part: 'pad' } } },
				},
				// Fits as its first choice, not as its second.
				{
					classes: ['sf-size-sm'],
					properties: {
						'font-size': { value: { firstSet: [{ part: 'glow' }, 'bold'] } },
					},
				},
				{ classes: ['sf-size-md'], specParts: { '--sf-gap': { value: red } } },
				{ classes: ['sf-size-lg'], parts: { glow: { value: red } } },
				{ classes: ['sf-size-xl'], makes: ['word-spacing'] },
			],
		},
		{
			...kid,
			parentParts: { glow: { value: red } },
			rules: [{ classes: ['sf-chip'], parentParts: { glow: { value: 'bold' } } }],
		},
	)
	const built = await build(db)
	const byPiece = (a, b) => a.piece.localeCompare(b.piece)
	const kept = (piece, cause) => ({ piece, outcome: 'kept', cause })
	assert.deepEqual(
		foundFor(built).toSorted(byPiece),
		[
			kept('the token --sf-text-base', doesntFitType('what this token holds', '<length>')),
			kept(
				'the token --sf-shadow-sm',
				doesntFitType("what a shadow token's offsetX holds", '<length>', {
					subject: 'Its offsetX',
				}),
			),
			kept(
				"the part wide's default (0 rules read it)",
				doesntFitType("the part's type", '<length>'),
			),
			kept('its formula for word-spacing (1 rule reads it)', doesntFit('word-spacing')),
			kept(
				'the rule for .sf-depth-2: its text-decoration-color',
				doesntFit('text-decoration-color', ' when its part tint is none'),
			),
			kept(
				'the rule for .sf-size-xs: its color',
				doesntFit('color', ' when its part nc is none'),
			),
			kept(
				'the rule for .sf-badge: its background-color',
				doesntFit('background-color', ' when its part nc is none'),
			),
			kept(
				'the rule for .sf-size-sm: its font-size',
				doesntFit('font-size', ` when "first that's set" gives its 2nd choice`),
			),
			kept(
				'the rule for .sf-size-md: its spec part --sf-gap',
				doesntFitType("the spec part --sf-gap's type", '<length>'),
			),
			kept(
				'the rule for .sf-size-lg: its part glow',
				doesntFitType("its part glow's type", '<length>'),
			),
		].toSorted(byPiece),
	)
	assert.deepEqual(foundFor(built, KID).toSorted(byPiece), [
		kept(
			"its value for its parent's part glow",
			doesntFitType("its parent's part glow's type", '<length>'),
		),
		kept(
			"the rule for .sf-chip: its parent's part glow",
			doesntFitType("its parent's part glow's type", '<length>'),
		),
	])
	assert.deepEqual(foundFor(built, root.id), [])
	// Each is written as it's stored.
	assert.match(built.css, /--sf-text-base: bold;/)
	assert.match(built.css, /word-spacing: rgb\(255 0 0\);/)
})

// ─── T-185's limits ──────────────────────────────────────────────────────
// What T-185 says the app holds, not the tables, where a file can say otherwise and the pass didn't
// catch it (T-214): kept with a warning where Sitefreq can still write it, else left out (T-206).

test("a shadow token that isn't one shadow is kept, with one warning saying what to write", async () => {
	const shadow = { color: red, offsetX: px(0), offsetY: px(1), blur: px(2), spread: px(0) }
	const { db } = await site({
		...trial,
		tokens: {
			'--sf-shadow-sm': { value: [shadow, shadow] },
			'--sf-shadow-md': { value: { token: '--sf-shadow-lg' } },
			'--sf-shadow-lg': { value: 'bold' },
			'--sf-shadow-xl': { value: 'none' },
		},
	})
	const found = foundFor(await build(db))
	assert.deepEqual(
		found.map(({ piece, outcome }) => ({ piece, outcome })),
		['sm', 'md', 'lg', 'xl'].map((size) => ({
			piece: `the token --sf-shadow-${size}`,
			outcome: 'kept',
		})),
	)
	const [several, read, form, none] = found
	assert.match(several.cause, /several shadows.*a rule's `box-shadow` can stack them/)
	assert.match(read.cause, /reads another token.*give it that shadow's own values/)
	assert.match(form.cause, /isn't a shadow in the theme file's form/)
	assert.match(none.cause, /for no shadow, give it lengths of 0 and the colour `transparent`/)
})

test('no shadow, as the warning says to write it, warns of nothing, alone and stacked', async () => {
	const { db } = await site({
		...trial,
		tokens: {
			'--sf-shadow-md': {
				value: {
					color: 'transparent',
					offsetX: px(0),
					offsetY: px(0),
					blur: px(0),
					spread: px(0),
				},
			},
		},
		rules: [
			...trial.rules,
			{
				classes: ['sf-badge'],
				properties: {
					'box-shadow': {
						value: [{ token: '--sf-shadow-md' }, ',', px(0), px(0), px(0), px(3), red],
					},
				},
			},
		],
	})
	assert.deepEqual(foundFor(await build(db)), [])
})

test('tokens that read each other in a loop are left out, each naming the loop', async () => {
	const reads = (token, role) => ({ value: { token, ...(role ? { role } : {}) } })
	const shadow = (colour) => ({
		value: { color: colour, offsetX: px(0), offsetY: px(1), blur: px(2), spread: px(0) },
	})
	const { db } = await site({
		...trial,
		tokens: {
			'--sf-text-xs': reads('--sf-text-xs'),
			'--sf-text-sm': reads('--sf-text-base'),
			'--sf-text-base': reads('--sf-text-lg'),
			'--sf-text-lg': reads('--sf-text-sm'),
			// Reads one of the loop without being in it: written, as any reader of a token left out.
			'--sf-text-xl': reads('--sf-text-sm'),
			// Each reads a piece of the other that reads nothing back: no loop.
			'--sf-shadow-sm': shadow({ token: '--sf-shadow-md', role: 'color' }),
			'--sf-shadow-md': {
				value: { ...shadow(red).value, blur: { token: '--sf-shadow-sm', role: 'spread' } },
			},
		},
	})
	const built = await build(db)
	const end = ', so a browser gives none of them a value'
	assert.deepEqual(
		foundFor(built).map(({ piece, outcome, cause }) => `${piece}: ${outcome}. ${cause}`),
		[
			'the token --sf-text-xs: leftOut. It reads itself, so a browser gives it no value',
			`the token --sf-text-sm: leftOut. It reads --sf-text-base, which reads --sf-text-lg, which reads it back${end}`,
			`the token --sf-text-base: leftOut. It reads --sf-text-lg, which reads --sf-text-sm, which reads it back${end}`,
			`the token --sf-text-lg: leftOut. It reads --sf-text-sm, which reads --sf-text-base, which reads it back${end}`,
		],
	)
	assert.match(built.css, /--sf-text-xl: var\(--sf-text-sm\);/)
})

test("a child's token that loops through its parent's, or the main theme's, is left out, and theirs stay", async () => {
	const { db } = await site(
		// Root's --sf-primary reads --sf-primary-4.
		{
			...trial,
			tokens: {
				'--sf-primary-4': { value: { token: '--sf-primary' } },
				'--sf-text-xl': { value: { token: '--sf-text-lg' } },
			},
		},
		{ ...kid, tokens: { '--sf-text-lg': { value: { token: '--sf-text-xl' } } } },
	)
	const built = await build(db)
	assert.deepEqual(foundFor(built, root.id), [])
	const cause = (read, theme) =>
		`It reads ${read}, which in ${theme} reads it back, so a browser gives none of them a value`
	assert.deepEqual(foundFor(built), [
		{
			piece: 'the token --sf-primary-4',
			outcome: 'leftOut',
			cause: cause('--sf-primary', 'Root'),
		},
	])
	assert.deepEqual(foundFor(built, KID), [
		{
			piece: 'the token --sf-text-lg',
			outcome: 'leftOut',
			cause: cause('--sf-text-xl', 'Trial'),
		},
	])
	assert.match(built.css, /--sf-primary: var\(--sf-primary-4\);/)
	assert.match(built.css, /--sf-text-xl: var\(--sf-text-lg\);/)
})

test('a loop that leaving a token out uncovers is found in the same build', async () => {
	// Without the child's own --sf-primary, Root's shows through, and reads --sf-primary-4 back.
	const { db } = await site(
		{ ...trial, tokens: { '--sf-text-xl': { value: px(2) } } },
		{
			...kid,
			tokens: {
				'--sf-primary': { value: { token: '--sf-primary' } },
				'--sf-primary-4': { value: { token: '--sf-primary' } },
			},
		},
	)
	const built = await build(db)
	assert.deepEqual(
		foundFor(built, KID).map(({ piece, cause }) => `${piece}: ${cause}`),
		[
			'the token --sf-primary: It reads itself, so a browser gives it no value',
			'the token --sf-primary-4: It reads --sf-primary, which in Root reads it back, so a browser gives none of them a value',
		],
	)
})

test("a main theme's token that loops through another's default is left out, and takes its own", async () => {
	const { db } = await site()
	const input = await readSiteDesign(db)
	const { css, warnings } = buildStylesheet(
		{
			...input,
			themeRows: {
				...input.themeRows,
				settingRows: input.themeRows.settingRows.filter(
					({ tokenName }) => tokenName !== '--sf-primary-4',
				),
			},
		},
		{
			tokenDefaults: {
				...TOKEN_DEFAULTS,
				'--sf-primary-4': { token: '--sf-primary' },
				'--sf-primary': red,
			},
		},
	)
	assert.deepEqual(foundFor({ warnings }, root.id), [
		{
			piece: 'the token --sf-primary',
			outcome: 'leftOut',
			cause: 'It reads --sf-primary-4, which by default reads it back, so a browser gives none of them a value',
		},
	])
	assert.match(css, /--sf-primary: 255 0 0;/)
	assert.match(css, /--sf-primary-4: var\(--sf-primary\);/)
})

test('a long loop is named by its first few tokens, and how many more', async () => {
	const sizes = ['xs', 'sm', 'base', 'lg', 'xl', '2xl'].map((size) => `--sf-text-${size}`)
	const tokens = Object.fromEntries(
		sizes.map((name, at) => [name, { value: { token: sizes[(at + 1) % sizes.length] } }]),
	)
	const { db } = await site({ ...trial, tokens })
	const [first] = foundFor(await build(db))
	assert.equal(
		first.cause,
		'It reads --sf-text-sm, which reads --sf-text-base, which reads --sf-text-lg, which reads on through 2 more tokens to it, so a browser gives none of them a value',
	)
})

test("a value css-tree gives up matching isn't said to be a misfit", async () => {
	const { db } = await site({
		...trial,
		parts: {
			...trial.parts,
			many: {
				label: 'Many',
				// So many ways to divide it that css-tree stops before it has tried them all.
				type: '[ <length>{1,17} ]{1,17}',
				default: Array.from({ length: 290 }, () => px(1)),
			},
		},
	})
	assert.deepEqual(foundFor(await build(db)), [])
})

test("a child reading a parent's token it also sets, so nothing reads back, is kept", async () => {
	const { db } = await site(trial, {
		...kid,
		tokens: {
			'--sf-primary-4': { value: { token: '--sf-primary' } },
			'--sf-primary': { value: red },
		},
	})
	assert.deepEqual(foundFor(await build(db), KID), [])
})

test('a theme built on a child is kept, with a warning that themes are two levels deep', async () => {
	const { db, enable } = await site()
	const grand = '00000000-0000-4000-8000-0000000000a3'
	await storeFile(
		db,
		themeFile.parse({
			engines,
			colorScheme: 'light',
			id: grand,
			name: 'Grand',
			class: 'theme-grand',
			version: '1.0.0',
			parent: { id: KID, versions: '^1.0.0' },
			rules: [{ classes: ['sf-chip'], properties: { opacity: { value: 0.25 } } }],
		}),
	)
	await enable([root.id, dark.id, TRIAL, KID, grand])
	const built = await build(db)
	assert.deepEqual(foundFor(built, grand), [
		{
			piece: 'the theme',
			outcome: 'kept',
			cause: "It's built on Kid, which is itself built on another theme: themes are two levels deep, a main theme and the themes built on it",
		},
	])
	assert.deepEqual(foundFor(built, KID), [])
	assert.match(built.css, /@scope \(\.theme-grand\) to \(\.theme-root\)[^@]*opacity: 0\.25/)
})

test('a rule setting a formula part is kept, with a warning that no rule sets one', async () => {
	const { db } = await site(
		{
			...trial,
			rules: [
				...trial.rules,
				{ classes: ['sf-size-sm'], parts: { twice: { value: px(9) } } },
			],
		},
		{
			...kid,
			rules: [
				...kid.rules,
				{ classes: ['sf-size-md'], parentParts: { twice: { value: null } } },
			],
		},
	)
	const built = await build(db)
	const cause =
		"It's a formula part, which no rule sets: it's worked out from its formula on each element that reads it"
	assert.deepEqual(foundFor(built), [
		{ piece: 'the rule for .sf-size-sm: its part twice', outcome: 'kept', cause },
	])
	assert.deepEqual(foundFor(built, KID), [
		{ piece: "the rule for .sf-size-md: its parent's part twice", outcome: 'kept', cause },
	])
	assert.match(built.css, /--sfp-theme-trial_twice: 9px;/)
	assert.match(built.css, /--sfp-theme-trial_twice: initial;/)
})

test("a child's value for the whole theme for its parent's formula part is left out", async () => {
	const { db } = await site(trial, {
		...kid,
		parentParts: { ...kid.parentParts, twice: { value: px(9) } },
	})
	const built = await build(db)
	assert.deepEqual(foundFor(built, KID), [
		{
			piece: "its value for its parent's part twice",
			outcome: 'leftOut',
			cause: "It's a formula part, worked out from its formula on each element that reads it, so it takes no value for the whole theme",
		},
	])
	assert.doesNotMatch(built.css, /--sfp-theme-trial_twice--theme-wide/)
	// Its other value for the whole theme stays.
	assert.match(built.css, /--sfp-theme-trial_glow--theme-wide: 3px;/)
})

test('a child making a property its parent makes is kept, with a warning on its formula', async () => {
	const { db } = await site(
		{
			...trial,
			madeProperties: { 'word-spacing': { value: px(1) } },
			rules: [...trial.rules, { classes: ['sf-size-sm'], makes: ['word-spacing'] }],
		},
		{
			...kid,
			madeProperties: { 'word-spacing': { value: px(2) } },
			rules: [...kid.rules, { classes: ['sf-size-md'], makes: ['word-spacing'] }],
		},
	)
	const built = await build(db)
	assert.deepEqual(foundFor(built, KID), [
		{
			piece: 'its formula for word-spacing (1 rule reads it)',
			outcome: 'kept',
			cause: "Trial, a theme it's built on, makes word-spacing too, and a property is made from parts in one place, as one formula hides the other: set Trial's parts that make it instead",
		},
	])
	assert.deepEqual(foundFor(built), [])
	assert.match(built.css, /word-spacing: 1px;/)
	assert.match(built.css, /word-spacing: 2px;/)
})

test("a child making a side its parent makes under the side's other name is warned the same way", async () => {
	const { db } = await site(
		{
			...trial,
			madeProperties: { 'padding-inline-start': { value: px(1) } },
			rules: [...trial.rules, { classes: ['sf-size-sm'], makes: ['padding-inline-start'] }],
		},
		{
			...kid,
			madeProperties: { 'padding-left': { value: px(2) } },
			rules: [...kid.rules, { classes: ['sf-size-md'], makes: ['padding-left'] }],
		},
	)
	assert.deepEqual(foundFor(await build(db), KID), [
		{
			piece: 'its formula for padding-left (1 rule reads it)',
			outcome: 'kept',
			cause: "Trial, a theme it's built on, makes padding-inline-start too (padding-left and padding-inline-start count as one: a logical and a physical side), and a property is made from parts in one place, as one formula hides the other: set Trial's parts that make it instead",
		},
	])
})

test('a made property no rule makes is kept, with a warning that it styles nothing', async () => {
	const making = { ...trial, madeProperties: { 'word-spacing': { value: px(1) } } }
	const alone = await build((await site(making)).db)
	assert.deepEqual(foundFor(alone), [
		{
			piece: 'its formula for word-spacing (0 rules read it)',
			outcome: 'kept',
			cause: "No rule of this theme, or of a theme built on it that's on, makes word-spacing with this formula, so it styles nothing",
		},
	])
	// A child's rule making it with its parent's formula is enough.
	const joined = await build(
		(
			await site(making, {
				...kid,
				rules: [...kid.rules, { classes: ['sf-size-md'], makes: ['word-spacing'] }],
			})
		).db,
	)
	assert.deepEqual(foundFor(joined), [])
	assert.match(joined.css, /word-spacing: 1px;/)
})
