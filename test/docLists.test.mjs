// From the root: node --test 'test/*.test.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { format } from 'prettier'
import CONFIG from '../prettier.config.js'
import {
	checkPage,
	guidePages,
	INDEX_KINDS,
	indexes,
	INTRODUCTION,
	listed,
	listPlaces,
	loadSpec,
	makeIndexes,
	makeLists,
	markdownFiles,
	pages,
} from './themeDocs.mjs'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const SPEC = await loadSpec(ROOT)

// Each page's lists are checked with the page (themeDocs.test.mjs); this is the one check across
// pages, so a class, token, rule or our root theme's part can't be missed or explained twice.
for (const [kind, entries] of [
	['class', SPEC.classes],
	['token', SPEC.tokens],
	['rule', SPEC.rules],
	['part', SPEC.parts],
])
	test(`each ${kind} is on exactly one ${kind} list`, () => {
		const all = pages(ROOT).flatMap((page) =>
			listed(readFileSync(ROOT + page, 'utf8'), kind).flat(),
		)
		assert.deepEqual(
			entries
				.map((entry) => entry.name)
				.filter((name) => all.filter((other) => other === name).length !== 1),
			[],
			`a ${kind} on no list, or on more than one`,
		)
	})

// The Reference's indexes are made from every page's lists, so the per-page hook can't check them.
const TEXTS = new Map(pages(ROOT).map((page) => [page, readFileSync(ROOT + page, 'utf8')]))
const PLACES = listPlaces(TEXTS)

test("the Reference's indexes are as every page's lists make them", () => {
	const stale = [...TEXTS].filter(
		([, text]) => makeIndexes(text, SPEC, PLACES, markdownFiles(ROOT)).made !== text,
	)
	assert.deepEqual(
		stale.map(([page]) => page),
		[],
		'an index not as the lists make it: run pnpm docs:lists',
	)
})

test('each index is on exactly one page', () => {
	const found = [...TEXTS.values()].flatMap(indexes)
	assert.deepEqual(
		INDEX_KINDS.filter((kind) => found.filter((other) => other === kind).length !== 1),
		[],
		'an index on no page, or on more than one',
	)
})

test('each class and token is listed on a Guide page', () => {
	const guide = guidePages(TEXTS.get(INTRODUCTION), markdownFiles(ROOT))
	assert.ok(guide.length > 1)
	assert.deepEqual(
		['class', 'token'].flatMap((kind) =>
			[...PLACES[kind]]
				.filter(([, { page }]) => !guide.includes(page))
				.map(([name, { page }]) => `${name}: on ${page}`),
		),
		[],
	)
})

test('an index has a line for each name in full, citing its list, and fails for a name no list holds', async () => {
	const spec = {
		classes: [{ name: 'sf-a', kind: 'bundle', description: 'A <span> holding text' }],
		tokensInFull: [
			{
				name: '--sf-b-1',
				listedAs: '--sf-b-*',
				description: 'Two',
				step: '1',
				deprecated: true,
			},
			{ name: '--sf-c', listedAs: '--sf-c', description: 'Three', deprecated: false },
		],
		madeClasses: [
			{
				name: 'sf-b-1',
				words: 'font size',
				token: '--sf-b-1',
				listedAs: '--sf-b-*',
				deprecated: true,
			},
		],
	}
	const places = listPlaces(
		new Map([
			[
				'docs/<one>/<page>.md',
				'# Page\n\n<!-- begin class list: sf-a -->\n<!-- end class list -->\n\n## Part ##\n\n```css\n## not a heading\n```\n\n<!-- begin token list: --sf-b-* --sf-c -->\n<!-- end token list -->\n',
			],
		]),
	)
	const index = (kind) =>
		`---\nkind: spec\nfor: [theme]\n---\n\n<!-- begin ${kind} index -->\n<!-- end ${kind} index -->\n`
	const body = (made) => made.slice(made.indexOf('-->\n\n') + 5, made.lastIndexOf('\n\n<!--'))
	const docs = ['docs/<one>/<page>.md', 'docs/<two>/<page>.md']
	const made = (kind) => makeIndexes(index(kind), spec, places, docs).made
	assert.equal(
		body(made('class')),
		'- **`sf-a`**: A \\<span\\> holding text (docs/<one>/<page>.md)',
	)
	assert.equal(
		body(made('made class')),
		'- **`sf-b-1`** (deprecated: a later release removes it): font size, from `--sf-b-1` (docs/<one>/<page>.md, "Part")',
	)
	assert.equal(
		body(made('token')),
		'- **`--sf-b-1`** (step 1, deprecated: a later release removes it): Two (docs/<one>/<page>.md, "Part")\n- **`--sf-c`**: Three (docs/<one>/<page>.md, "Part")',
	)
	assert.equal(
		body(makeIndexes(index('token'), spec, places, ['docs/<one>/<page>.md']).made),
		'- **`--sf-b-1`** (step 1, deprecated: a later release removes it): Two (<page>.md, "Part")\n- **`--sf-c`**: Three (<page>.md, "Part")',
	)
	for (const kind of ['class', 'made class', 'token'])
		assert.equal(await format(made(kind), { ...CONFIG, parser: 'markdown' }), made(kind))
	const none = { class: new Map(), token: new Map() }
	assert.deepEqual(makeIndexes(index('class'), spec, none, docs), {
		made: index('class'),
		missing: [{ kind: 'class', name: 'sf-a' }],
	})
})

const page = (kind, list) =>
	`---\nkind: spec\nfor: [theme]\n---\n<!-- begin ${kind} list: ${list} -->\n\n${'```text\n```'}\n\n<!-- end ${kind} list -->\n`
const block = (made) =>
	made.slice(made.indexOf('```text\n') + 8, made.lastIndexOf('\n```')).split('\n')

test("a list is made from the data: each meaning in a column, wrapped, and what's out of date fails", () => {
	const spec = {
		classes: [
			{ name: 'sf-a', kind: 'bundle', description: 'One' },
			{
				name: 'sf-long',
				kind: 'bundle',
				description: 'word '.repeat(30).trim(),
				examples: ['x', 'y'],
			},
		],
		tokens: [],
	}
	const { made } = makeLists(page('class', 'sf-long sf-a'), spec)
	assert.deepEqual(block(made), [
		'sf-long   ' + 'word '.repeat(18).trim(),
		'          ' + 'word '.repeat(12).trim(),
		'          e.g. x, y',
		'sf-a      One',
	])
	assert.ok(block(made).every((line) => line.length <= 100))
	assert.deepEqual(checkPage('a page', made, spec), [])
	assert.deepEqual(checkPage('a page', page('class', 'sf-long sf-a'), spec), [
		"a page: a list isn't as the data makes it: run pnpm docs:lists",
	])
	assert.deepEqual(checkPage('a page', page('class', 'sf-none'), spec), [
		"a page: a class list names sf-none, which design-system/vocabulary.ts hasn't",
	])
})

test("a token list gives a range's steps and the classes a token makes under its meaning", () => {
	const spec = {
		classes: [],
		tokens: [
			{
				name: '--sf-a-*',
				description: 'A range',
				steps: ['1', '2'],
				deprecatedSteps: ['2'],
				classes: ['sf-a-*'],
			},
			{ name: '--sf-b', description: 'One value', deprecated: false, classes: [] },
			{ name: '--sf-c', description: 'Going', deprecated: true, classes: [] },
		],
	}
	const { made } = makeLists(page('token', '--sf-a-* --sf-b --sf-c'), spec)
	assert.deepEqual(block(made), [
		'--sf-a-*   A range',
		'           steps: 1, 2',
		'           classes: sf-a-*',
		'           deprecated steps: 2',
		'--sf-b     One value',
		'--sf-c     Going',
		'           deprecated: a later release removes it',
	])
	assert.deepEqual(checkPage('a page', page('token', '--sf-d'), spec), [
		"a page: a token list names --sf-d, which design-system/tokens.ts hasn't",
	])
})

test('a rule list is a bullet a rule, one line each, which prettier leaves as it is', async () => {
	const spec = {
		classes: [],
		tokens: [],
		rules: [
			{ name: 'a-rule', type: 'problem', description: 'One' },
			// A long description whose wrapped line would start `+ `, which prettier reads as a list.
			{
				name: 'b-rule',
				type: 'suggestion',
				description: `${'word '.repeat(18)}calc(var(--sf-padding) + 1rem) (layout.md, "Layout primitives").`,
			},
		],
	}
	const empty = `---\nkind: spec\nfor: [theme]\n---\n\n<!-- begin rule list: a-rule b-rule -->\n\n<!-- end rule list -->\n`
	const { made } = makeLists(empty, spec)
	const lines = made.slice(made.indexOf('-->\n\n') + 5, made.lastIndexOf('\n\n<!--')).split('\n')
	assert.deepEqual(lines, [
		'- **`a-rule`**: One',
		`- **\`b-rule\`** (a suggestion): ${spec.rules[1].description}`,
	])
	assert.equal(await format(made, { ...CONFIG, parser: 'markdown' }), made)
	assert.deepEqual(checkPage('a page', page('rule', 'c-rule'), spec), [
		"a page: a rule list names c-rule, which design-system/validatorRules.ts hasn't",
	])
})

test("a name list is the layouts' arrays of names, not their other exports", () => {
	const names = SPEC.lists.map((list) => list.name)
	assert.ok(names.includes('COLLAPSE_HOSTS'))
	assert.ok(!names.includes('COLLAPSE_PREFIX') && !names.includes('SHAPES'))
})

test("a name list runs an array's names in code marks, wrapped, with nothing after", async () => {
	const many = Array.from({ length: 20 }, (_, index) => `sl-name-${index}`)
	const spec = {
		classes: [],
		tokens: [],
		rules: [],
		lists: [
			{ name: 'SHORT', items: ['sl-a', 'sl-b'] },
			{ name: 'LONG', items: many },
		],
	}
	const names = (array, body = '') =>
		`---\nkind: spec\nfor: [theme]\n---\n\nOne of these:\n\n<!-- begin name list: ${array} -->\n\n${body}<!-- end name list -->\n`
	assert.equal(makeLists(names('SHORT'), spec).made, names('SHORT', '`sl-a`, `sl-b`\n\n'))
	const { made } = makeLists(names('LONG'), spec)
	const lines = made.slice(made.indexOf('-->\n\n') + 5, made.lastIndexOf('\n\n<!--')).split('\n')
	assert.ok(lines.length > 1)
	assert.ok(lines.every((line) => line.startsWith('`') && line.length <= 100))
	assert.equal(lines.join(' '), many.map((name) => `\`${name}\``).join(', '))
	assert.deepEqual(checkPage('a page', made, spec), [])
	assert.equal(await format(made, { ...CONFIG, parser: 'markdown' }), made)
	assert.deepEqual(checkPage('a page', names('NONE'), spec), [
		"a page: a name list names NONE, which design-system/layouts.ts or design-system/elements.ts hasn't",
	])
})
