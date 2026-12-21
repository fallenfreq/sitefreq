// From api/: pnpm test, which builds dist/ first. The build's pass (T-206): it keeps what it can
// still write and warns about the rest. A small theme built on Root is loaded into a database, and
// each case breaks one of its rows as a release that removed a name would leave them: the
// database's copy of the names keeps every name, so a row may name one the code no longer has.
import { TOKEN_DEFAULTS } from '@sitefreq/design-system/tokens'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { tokenDeclarations } from '../dist/domain/css/themeTokensCss.js'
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
import { loadThemeFile } from '../dist/domain/themeLoad.js'
import { setEnabledThemes } from '../dist/domain/themes.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'
import { dark, root } from './themeFiles.mjs'

const TRIAL = '00000000-0000-4000-8000-0000000000a1'
const KID = '00000000-0000-4000-8000-0000000000a2'
const px = (value) => ({ value, unit: 'px' })
const red = { colorSpace: 'srgb', components: [1, 0, 0], alpha: 1 }

// A theme built on Root, as small as the cases need.
const trial = {
	engines: { sitefreq: '>=1.0.0' },
	id: TRIAL,
	name: 'Trial',
	class: 'theme-trial',
	version: '1.0.0',
	parent: root.id,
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
				color: { value: red },
				'box-shadow': { value: { token: '--sf-shadow-md', role: 'color' } },
			},
		},
		{
			classes: ['sf-depth-1'],
			specParts: { '--sf-gap': { value: px(4) } },
			properties: { 'outline-width': { value: { part: 'twice' } } },
		},
	],
}
// Its child, for what a child takes from its parent.
const kid = {
	engines: { sitefreq: '>=1.0.0' },
	id: KID,
	name: 'Kid',
	class: 'theme-kid',
	version: '1.0.0',
	parent: TRIAL,
	parentParts: { glow: { value: px(3) } },
	rules: [{ classes: ['sf-chip'], parentParts: { glow: { value: px(5) } } }],
}

async function site() {
	const d1 = createMemoryD1()
	const db = drizzle(d1)
	await seed(db)
	for (const file of [trial, kid]) await loadThemeFile(db, themeFile.parse(file))
	await setEnabledThemes(db, [root.id, dark.id, TRIAL, KID])
	const rows = async (query, ...binds) =>
		(
			await d1
				.prepare(query)
				.bind(...binds)
				.all()
		).results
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
				 WHERE theme_rules.theme_id = ? AND class_name = ?`,
				themeId,
				className,
			)
		)[0].id
	const settingOf = async (where, ...binds) =>
		(await rows(`SELECT id, value FROM theme_settings WHERE ${where}`, ...binds))[0]
	return { db, rows, run, ruleOf, settingOf }
}

const build = async (db) => buildStylesheet(await readSiteDesign(db))
// What the build warned about, for one theme, a piece at a time.
const foundFor = (built, themeId = TRIAL) =>
	built.warnings.list
		.filter((warning) => warning.themeId === themeId)
		.flatMap(({ pieces, outcome, cause }) => pieces.map((piece) => ({ piece, outcome, cause })))
const hasNo = (kind, name) => `This release of Sitefreq has no ${kind} ${name}`

test('Root, Dark and a theme built on Root build with nothing to warn about', async () => {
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
				`UPDATE theme_settings SET token_name = '--sf-gone' WHERE theme_id = ? AND token_name = '--sf-text-xl'`,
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
			const setting = await settingOf(`theme_id = ? AND token_name = '--sf-text-xl'`, TRIAL)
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
				`rule_id = ? AND property = 'color'`,
				await ruleOf(TRIAL, 'sf-chip'),
			)
			await run(
				`UPDATE theme_settings SET value = ? WHERE id = ?`,
				setting.value.replace('"srgb"', '"cmyk"'),
				setting.id,
			)
		},
		piece: 'the rule for .sf-chip: its color',
		cause: hasNo('colour space', 'cmyk'),
		shows: /color: color\(cmyk 1 0 0\);/,
	},
	function: {
		outcome: 'kept',
		async breakIt({ run, settingOf }) {
			const setting = await settingOf(
				`theme_id = ? AND rule_id IS NULL AND value LIKE '%calc%'`,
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
	partType: {
		outcome: 'kept',
		async breakIt({ run }) {
			await run(
				`UPDATE parts SET value_type = '<gone>' WHERE theme_id = ? AND name = 'glow'`,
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
		`rule_id = ? AND property = 'outline-width'`,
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
	await run(`UPDATE themes SET activation_class = 'Not a class!' WHERE id = ?`, TRIAL)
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
	await run(`UPDATE themes SET activation_class = NULL WHERE id = ?`, root.id)
	await assert.rejects(build(db), { name: 'BuildStop', kind: 'mainThemeDamaged' })
})

test('a formula that is never written takes its part, and what reads the part, with it', async () => {
	const { db, run, settingOf } = await site()
	const setting = await settingOf(
		`theme_id = ? AND rule_id IS NULL AND value LIKE '%calc%'`,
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
			piece: 'the rule for .sf-depth-1: its outline-width',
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
		`INSERT INTO theme_rules (id, theme_id, keyboard_focus, shape_key) VALUES (?, ?, 0, ?)`,
		copy,
		TRIAL,
		`${rule.shape_key}~`,
	)
	await run(
		`INSERT INTO theme_rule_classes (rule_id, worn_by, class_name) VALUES (?, 'styled', 'sf-chip')`,
		copy,
	)
	await run(
		`INSERT INTO theme_settings (id, theme_id, rule_id, property, value) VALUES (?, ?, ?, 'opacity', '0.75')`,
		'00000000-0000-4000-8000-0000000000c2',
		TRIAL,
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
	const [rootPart] = await rows(`SELECT id, name FROM parts WHERE theme_id = ? LIMIT 1`, root.id)
	await run(
		`UPDATE theme_settings SET part_id = ? WHERE theme_id = ? AND rule_id IS NULL`,
		rootPart.id,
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
	const setting = await settingOf(`theme_id = ? AND token_name = '--sf-primary'`, TRIAL)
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
	const { db, run, rows } = await site()
	const fallback = /--sfp-theme-root_tint-base-color--theme-wide/
	assert.match((await build(db)).css, fallback)
	const [part] = await rows(
		`SELECT id FROM parts WHERE theme_id = ? AND name = 'tint-base-color'`,
		root.id,
	)
	await run(
		`UPDATE theme_settings SET value = '{"nonsense":1}' WHERE theme_id = ? AND part_id = ?`,
		dark.id,
		part.id,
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
	await run(`UPDATE themes SET sitefreq_range = '>=9.0.0' WHERE id = ?`, TRIAL)
	const built = await build(db)
	assert.deepEqual(foundFor(built), [
		{
			piece: 'the theme',
			outcome: 'advice',
			cause: 'It was made on Sitefreq 9.0.0, newer than this one (1.0.0): update Sitefreq again, or switch to an older release of the theme',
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
		tokenDeclarations(name, parsed.data)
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
	const tokenDefaults = { '--sf-spacing-xl': { value: 3, unit: 'rem' } }
	const { db, run, rows } = await site()
	const withDefault = async () => buildStylesheet(await readSiteDesign(db), { tokenDefaults })
	// Root sets it: its own value stands.
	const own = (await withDefault()).enabledTokens.find(({ name }) => name === '--sf-spacing-xl')
	assert.notEqual(own.value, '3rem')
	// Its value left out: the default.
	await run(
		`UPDATE theme_settings SET value = '{"nonsense":1}' WHERE theme_id = ? AND token_name = '--sf-spacing-xl'`,
		root.id,
	)
	const leftOut = await withDefault()
	assert.equal(leftOut.enabledTokens.find(({ name }) => name === '--sf-spacing-xl').value, '3rem')
	// Not set at all: the default, its classes and the editor's option.
	await run(
		`DELETE FROM theme_settings WHERE theme_id = ? AND token_name = '--sf-spacing-xl'`,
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
			`SELECT id FROM theme_settings WHERE theme_id = ? AND token_name = '--sf-spacing-xl'`,
			root.id,
		),
		[],
	)
})
