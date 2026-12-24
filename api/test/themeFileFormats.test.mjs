// From api/: pnpm test, which builds dist/ first. The theme file's formats (T-180's "The format
// list"): the walk that brings a file to today's form, on made-up formats, and this release's list.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import semver from 'semver'
import { z } from 'zod'
import {
	formatBefore,
	madeOn,
	THEME_FILE_FORMATS,
	todaysFormat,
	todaysFormatSince,
	toTodaysThemeFile,
} from '../dist/domain/themeFileFormats.js'
import { LAST_CHANGE_FOR_THEMES, PLATFORM_VERSION } from '../dist/version.js'
import { root } from './themeFiles.mjs'

const engines = (made) => ({ engines: { sitefreq: `>=${made}` } })
const anyEngines = { engines: z.object({ sitefreq: z.string() }) }
// Three formats: a name, then the name under another key, then today's, which holds it in a list.
const today = todaysFormat({
	since: '3.0.0',
	schema: z.strictObject({ ...anyEngines, names: z.array(z.string().min(2)) }),
})
const second = formatBefore(today, {
	since: '2.0.0',
	schema: z.strictObject({ ...anyEngines, name: z.string() }),
	toNext: ({ name, ...rest }) => ({ ...rest, names: [name] }),
})
const first = formatBefore(second, {
	since: '1.0.0',
	schema: z.strictObject({ ...anyEngines, title: z.string() }),
	toNext: ({ title, ...rest }) => ({ ...rest, name: title }),
})
const walk = (json, lastChange = '3.0.0') =>
	toTodaysThemeFile(json, [first, second, today], lastChange)

test('a file is read by the newest format begun by the version it was made on, then brought to today’s', () => {
	for (const [made, own] of [
		['1.9.9', { title: 'Main' }],
		['2.0.0', { name: 'Main' }],
	])
		assert.deepEqual(walk({ ...engines(made), ...own }), {
			madeBeforeLastChange: made,
			read: { file: { ...engines(made), names: ['Main'] } },
		})
	assert.deepEqual(walk({ ...engines('3.4.0'), names: ['Main'] }), {
		read: { file: { ...engines('3.4.0'), names: ['Main'] } },
	})
	// Another format's form isn't tried.
	assert.ok('issues' in walk({ ...engines('2.0.0'), title: 'Main' }).read)
})

test('what a step gives is checked by the next format’s schema', () => {
	const { read } = walk({ ...engines('1.0.0'), title: 'M' })
	assert.deepEqual(
		read.issues.map(({ path }) => path),
		[['names', 0]],
	)
})

test('a file’s age is its own fact: the last change also rises with no change of format', () => {
	const file = { ...engines('3.4.0'), names: ['Main'] }
	assert.deepEqual(walk(file, '3.5.0'), { madeBeforeLastChange: '3.4.0', read: { file } })
	assert.equal(walk(file, '3.4.0').madeBeforeLastChange, undefined)
})

test('a version that can’t be read is left for today’s schema to say, never taken as an old one', () => {
	for (const sitefreq of ['*', '<4', '>=1', '^1.0.0', 4])
		assert.equal(madeOn({ engines: { sitefreq } }), undefined)
	for (const json of [null, 'x', [], {}, { engines: null }]) {
		assert.equal(madeOn(json), undefined)
		assert.ok('issues' in walk(json).read)
	}
	const { madeBeforeLastChange, read } = toTodaysThemeFile({
		...root,
		engines: { sitefreq: '*' },
	})
	assert.equal(madeBeforeLastChange, undefined)
	assert.deepEqual(
		read.issues.map(({ path }) => path.join('.')),
		['engines.sitefreq'],
	)
})

test("this release's formats run oldest first, and today's had begun by the last change", () => {
	const began = THEME_FILE_FORMATS.map(({ since }) => since)
	assert.deepEqual(began, began.toSorted(semver.compare))
	assert.equal(todaysFormatSince(), began.at(-1))
	assert.ok(semver.lte(todaysFormatSince(), LAST_CHANGE_FOR_THEMES))
	assert.ok(semver.lte(LAST_CHANGE_FOR_THEMES, PLATFORM_VERSION))
	assert.deepEqual(toTodaysThemeFile(root), { read: { file: root } })
})
