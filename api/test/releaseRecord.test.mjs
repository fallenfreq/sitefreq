// From api/: pnpm test, which builds dist/ first. The record of the last release (T-206): it is this
// release, so any change to what themes can use is a release; the platform's packages state its
// version; the release's rules, on records made up for them; and the platform's own fixed CSS reads
// no token or spec part the spec hasn't.
import { parse, walk } from '@eslint/css-tree'
import { SPEC_VERSION } from '@sitefreq/design-system/version'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import semver from 'semver'
import { specStandingOf } from '../dist/domain/css/themeTokensCss.js'
import { DEPRECATED_NAMES, NAME_KINDS, RELEASE_NAMES } from '../dist/domain/releaseNames.js'
import {
	changesForThemes,
	describeChanges,
	nextRelease,
	releaseRecord,
	thisRelease,
} from '../dist/domain/releaseRecord.js'
import { seed } from '../dist/domain/seed.js'
import { readSiteDesign } from '../dist/domain/siteDesign.js'
import { buildStylesheet } from '../dist/domain/stylesheetBuilder.js'
import { LAST_CHANGE_FOR_THEMES, PLATFORM_VERSION } from '../dist/version.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'

const RECORD = new URL('../last-release.json', import.meta.url)

test('the last release is this release: a change to what themes can use is made a release', () => {
	const last = releaseRecord.parse(JSON.parse(readFileSync(RECORD, 'utf8')))
	const now = thisRelease()
	const changes = describeChanges(changesForThemes(last, now))
	const versions = ({ platform, spec, lastChangeForThemes }) => ({
		platform,
		spec,
		lastChangeForThemes,
	})
	assert.deepEqual(
		versions(now),
		versions(last),
		"The versions differ from the last release's record: only `pnpm release` changes them",
	)
	assert.deepEqual(
		changes,
		[],
		`What themes can use changed since the last release: make a release (\`pnpm release <major|minor|patch>\`)\n${changes.join('\n')}`,
	)
	// What describeChanges doesn't list: each list's order.
	assert.deepEqual(now, last)
})

test('every deprecated name is one this release has', () => {
	for (const kind of NAME_KINDS)
		for (const name of DEPRECATED_NAMES[kind])
			assert.ok(RELEASE_NAMES[kind].includes(name), `${name} is no ${kind} of this release`)
})

test("the platform's packages state its version, the design system the spec's", () => {
	const packages = JSON.parse(
		execFileSync('pnpm', ['ls', '--recursive', '--depth', '-1', '--json'], {
			encoding: 'utf8',
		}),
	)
	const root = join(import.meta.dirname, '../..')
	const platform = packages.filter(
		({ name, path }) => path === root || name.startsWith('@sitefreq/'),
	)
	assert.ok(platform.length > 2)
	for (const { name, path, version } of platform)
		assert.equal(
			version,
			name === '@sitefreq/design-system' ? SPEC_VERSION : PLATFORM_VERSION,
			`${name} (${path})`,
		)
})

test("the platform's own themes state at least the last change to what themes can use", () => {
	for (const name of ['root.json', 'dark.json']) {
		const file = JSON.parse(readFileSync(new URL(`../themes/${name}`, import.meta.url), 'utf8'))
		const made = semver.minVersion(file.engines.sitefreq)?.version
		assert.ok(
			made !== undefined && semver.gte(made, LAST_CHANGE_FOR_THEMES),
			`${name} states ${file.engines.sitefreq}: raise it to >=${LAST_CHANGE_FOR_THEMES} by hand`,
		)
	}
})

// ─── The release's rules, on made-up records ─────────────────────────────

const noNames = () => Object.fromEntries(NAME_KINDS.map((kind) => [kind, []]))
const record = ({
	names = {},
	deprecated = {},
	grammar = {},
	tokenDefaults = [],
	places = {},
} = {}) => ({
	platform: '1.4.2',
	spec: '1.2.0',
	lastChangeForThemes: '1.0.0',
	names: { ...noNames(), class: ['sf-card', 'sf-old'], unit: ['px', 'rem'], ...names },
	deprecated: { ...noNames(), ...deprecated },
	grammar: { "<'color'>": '<color>', ...grammar },
	tokenDefaults,
	places: { color: 'anyRule', display: 'ownContent', margin: 'decorations', ...places },
})
const canUse = ({ names, deprecated, grammar, tokenDefaults, places }) => ({
	names,
	deprecated,
	grammar,
	tokenDefaults,
	places,
})
const released = (last, now, choices) => {
	const next = nextRelease(last, canUse(now), choices)
	assert.ok('record' in next, next.refused?.join('\n'))
	const { platform, spec, lastChangeForThemes } = next.record
	return { platform, spec, lastChangeForThemes }
}

test('nothing changed for themes: the platform takes the bump asked, the spec stays', () => {
	assert.deepEqual(released(record(), record(), { bump: 'patch' }), {
		platform: '1.4.3',
		spec: '1.2.0',
		lastChangeForThemes: '1.0.0',
	})
})

test('a name removed without being deprecated in the last release is refused, of any kind', () => {
	for (const [kind, names] of [
		['class', ['sf-card']],
		['unit', ['rem']],
	]) {
		const next = nextRelease(record(), canUse(record({ names: { [kind]: names } })), {
			bump: 'major',
		})
		assert.ok('refused' in next)
		assert.match(next.refused.join('\n'), /was removed without being deprecated first/)
	}
})

test('removing a deprecated name is a major of the platform and the spec, and the last change for themes', () => {
	const last = record({ deprecated: { class: ['sf-old'] } })
	const now = record({ names: { class: ['sf-card'] } })
	assert.deepEqual(released(last, now, { bump: 'patch' }), {
		platform: '2.0.0',
		spec: '2.0.0',
		lastChangeForThemes: '2.0.0',
	})
})

test('adding or deprecating a name is at least a minor of both; a bigger bump asked stands', () => {
	const added = record({ names: { class: ['sf-card', 'sf-new', 'sf-old'] } })
	const deprecated = record({ deprecated: { class: ['sf-old'] } })
	for (const now of [added, deprecated])
		assert.deepEqual(released(record(), now, { bump: 'patch' }), {
			platform: '1.5.0',
			spec: '1.3.0',
			lastChangeForThemes: '1.0.0',
		})
	assert.equal(released(record(), added, { bump: 'major' }).platform, '2.0.0')
})

test("a change to css-tree's rules needs the maintainer's word on whether it takes anything away", () => {
	const now = record({ grammar: { "<'color'>": '<color> | <named-color>' } })
	const next = nextRelease(record(), canUse(now), { bump: 'patch' })
	assert.ok('refused' in next)
	assert.match(next.refused.join('\n'), /css-tree's rules changed for <'color'>/)
	assert.deepEqual(released(record(), now, { bump: 'patch', grammar: 'adds' }), {
		platform: '1.5.0',
		spec: '1.3.0',
		lastChangeForThemes: '1.0.0',
	})
	assert.deepEqual(released(record(), now, { bump: 'patch', grammar: 'takes-away' }), {
		platform: '2.0.0',
		spec: '2.0.0',
		lastChangeForThemes: '2.0.0',
	})
})

test('the changes say exactly which names and rules differ, both ways', () => {
	const last = record({ deprecated: { unit: ['px'] }, grammar: { '<gone>': 'a' } })
	const now = record({
		names: { class: ['sf-card', 'sf-new', 'sf-old'], unit: ['rem'] },
		grammar: { '<new>': 'b' },
	})
	assert.deepEqual(changesForThemes(last, canUse(now)), {
		removed: { unit: ['px'] },
		added: { class: ['sf-new'] },
		deprecated: {},
		undeprecated: { unit: ['px'] },
		grammar: ['<gone>', '<new>'],
		defaultsAdded: [],
		defaultsRemoved: [],
		placesStricter: [],
		placesLooser: [],
	})
})

test("a property's place made stricter is a major of both and the last change; looser, at least a minor", () => {
	for (const places of [{ color: 'ownContent' }, { display: 'decorations' }])
		assert.deepEqual(released(record(), record({ places }), { bump: 'patch' }), {
			platform: '2.0.0',
			spec: '2.0.0',
			lastChangeForThemes: '2.0.0',
		})
	for (const places of [{ margin: 'ownContent' }, { display: 'anyRule' }])
		assert.deepEqual(released(record(), record({ places }), { bump: 'patch' }), {
			platform: '1.5.0',
			spec: '1.3.0',
			lastChangeForThemes: '1.0.0',
		})
	const changes = changesForThemes(
		record(),
		canUse(
			record({ places: { color: 'decorations', margin: 'anyRule', width: 'ownContent' } }),
		),
	)
	assert.deepEqual([changes.placesStricter, changes.placesLooser], [['color'], ['margin']])
	assert.deepEqual(describeChanges(changes), [
		'Set in fewer places: color',
		'Set in more places: margin',
	])
})

// ─── The platform's own fixed CSS ────────────────────────────────────────

test("the stylesheet's fixed CSS reads no token or spec part the spec hasn't", async () => {
	const db = drizzle(createMemoryD1())
	await seed(db)
	const { css } = buildStylesheet(await readSiteDesign(db))
	const ast = parse(css, { parseCustomProperty: true })
	// What the stylesheet itself sets: parts, steps and the fixed CSS's own.
	const set = new Set()
	walk(ast, {
		enter(node) {
			if (node.type === 'Declaration' && node.property.startsWith('--'))
				set.add(node.property)
			if (node.type === 'Atrule' && node.name === 'property' && node.prelude)
				walk(node.prelude, (inner) => {
					if (inner.type === 'Identifier') set.add(inner.name)
				})
		},
	})
	// A deprecated name is still read: the classes made from a token keep reading it until it's
	// removed. The app's own code moves off it at once (client/test/appTokenNames.test.mjs).
	const refused = new Set()
	walk(ast, {
		visit: 'Function',
		enter(node) {
			if (node.name.toLowerCase() !== 'var') return
			const read = node.children.first
			if (read?.type !== 'Identifier' || !/^--sfx?-/.test(read.name)) return
			if (specStandingOf(read.name) === 'unknown' && !set.has(read.name))
				refused.add(read.name)
		},
	})
	assert.deepEqual([...refused], [])
})

test('a token the spec adds comes with a default, and a default stays', () => {
	const withToken = (tokenDefaults) =>
		record({ names: { token: ['--sf-old', '--sf-new'] }, tokenDefaults })
	const last = record({ names: { token: ['--sf-old'] } })
	const without = nextRelease(last, canUse(withToken([])), { bump: 'minor' })
	assert.ok('refused' in without)
	assert.match(without.refused.join('\n'), /The token --sf-new was added without a default/)
	assert.deepEqual(released(last, withToken(['--sf-new']), { bump: 'patch' }), {
		platform: '1.5.0',
		spec: '1.3.0',
		lastChangeForThemes: '1.0.0',
	})
	const lost = nextRelease(withToken(['--sf-new']), canUse(withToken([])), { bump: 'major' })
	assert.ok('refused' in lost)
	assert.match(lost.refused.join('\n'), /The token --sf-new lost its default/)
})
