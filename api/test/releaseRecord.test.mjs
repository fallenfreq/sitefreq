// From api/: pnpm test, which builds dist/ first. The record of the last release (T-206): it is this
// release, so any change to what themes can use, or to Root or Dark (T-224), is a release; the
// platform's packages state its version; the release's rules, on records and theme files made up
// for them; and the platform's own fixed CSS reads no token or spec part the spec hasn't.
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
import { platformThemeFiles } from '../dist/domain/platformThemes.js'
import { DEPRECATED_NAMES, NAME_KINDS, RELEASE_NAMES } from '../dist/domain/releaseNames.js'
import {
	changesForThemes,
	describeChanges,
	nextPlatformThemes,
	nextRelease as nextReleaseOf,
	platformThemesOf,
	releaseRecord,
	thisRelease,
} from '../dist/domain/releaseRecord.js'
import { seed } from '../dist/domain/seed.js'
import { readSiteDesign } from '../dist/domain/siteDesign.js'
import { buildStylesheet } from '../dist/domain/stylesheetBuilder.js'
import { madeOnSitefreq, themeFileFormat } from '../dist/domain/themeFile.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { LAST_CHANGE_FOR_THEMES, PLATFORM_VERSION } from '../dist/version.js'

const RECORD = new URL('../last-release.json', import.meta.url)

const lastRecord = () => releaseRecord.parse(JSON.parse(readFileSync(RECORD, 'utf8')))
const RELEASE = '`pnpm land -- <major|minor|patch>`'

test('the last release is this release: a change to what themes can use is made a release', async () => {
	const last = lastRecord()
	const now = await thisRelease()
	const changes = describeChanges(changesForThemes(last, now))
	const versions = ({ platform, spec, lastChangeForThemes }) => ({
		platform,
		spec,
		lastChangeForThemes,
	})
	assert.deepEqual(
		versions(now),
		versions(last),
		"The versions differ from the last release's record: only a release changes them (`pnpm land -- <major|minor|patch>`)",
	)
	assert.deepEqual(
		changes,
		[],
		`What themes can use changed since the last release: make a release (${RELEASE})\n${changes.join('\n')}`,
	)
	assert.deepEqual(
		now.platformThemes,
		last.platformThemes,
		`Root or Dark changed since the last release: make a release (${RELEASE})`,
	)
	// What describeChanges doesn't list: each list's order. The spec package's fingerprint is the
	// release command's to read and compare.
	const { specPackageHash, ...lastLessPackage } = last
	assert.match(specPackageHash, /^[0-9a-f]{64}$/)
	assert.deepEqual(now, lastLessPackage)
})

test('a record made before a kind of name existed has none of it, so its names are added', () => {
	const record = JSON.parse(readFileSync(RECORD, 'utf8'))
	delete record.names.codeScheme
	delete record.deprecated.codeScheme
	const last = releaseRecord.parse(record)
	assert.deepEqual(last.names.codeScheme, [])
	const now = { ...last, names: { ...last.names, codeScheme: ['nord'] } }
	assert.deepEqual(changesForThemes(last, now).added, { codeScheme: ['nord'] })
	// A record that's damaged is still refused.
	for (const names of [undefined, null, [], { ...record.names, gone: [] }])
		assert.throws(() => releaseRecord.parse({ ...record, names }))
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
	for (const { name, file } of platformThemeFiles()) {
		const made = semver.minVersion(file.engines.sitefreq)?.version
		assert.ok(
			made !== undefined && semver.gte(made, LAST_CHANGE_FOR_THEMES),
			`${name} states ${file.engines.sitefreq}, below ${LAST_CHANGE_FOR_THEMES}: ${RELEASE} writes it`,
		)
	}
})

test("the platform's theme files are named as they are in api/themes/", () => {
	for (const { name, file } of platformThemeFiles())
		assert.deepEqual(
			file,
			JSON.parse(readFileSync(new URL(`../themes/${name}`, import.meta.url), 'utf8')),
		)
})

// ─── The release's rules, on made-up records ─────────────────────────────

const noNames = () => Object.fromEntries(NAME_KINDS.map((kind) => [kind, []]))
const record = ({
	names = {},
	deprecated = {},
	grammar = {},
	valueTypes = {},
	tokenDefaults = [],
	places = {},
	themeFileFormatHash = 'format-1',
	specPackageHash = 'package-1',
} = {}) => ({
	platform: '1.4.2',
	spec: '1.2.0',
	lastChangeForThemes: '1.0.0',
	names: { ...noNames(), class: ['sf-card', 'sf-old'], unit: ['px', 'rem'], ...names },
	deprecated: { ...noNames(), ...deprecated },
	grammar: { "<'color'>": '<color>', ...grammar },
	valueTypes: {
		length: '<length>',
		'shadow.blur': '<length>',
		'shadow.inset': null,
		...valueTypes,
	},
	tokenDefaults,
	places: { color: 'anyRule', display: 'ownContent', margin: 'decorations', ...places },
	themeFileFormatHash,
	specPackageHash,
})
// The spec package as the last release's, unless a test says.
const nextRelease = (last, now, choices) =>
	nextReleaseOf(last, now, { specPackageHash: 'package-1', ...choices })
const canUse = ({
	names,
	deprecated,
	grammar,
	valueTypes,
	tokenDefaults,
	places,
	themeFileFormatHash,
}) => ({
	names,
	deprecated,
	grammar,
	valueTypes,
	tokenDefaults,
	places,
	themeFileFormatHash,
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

test('on 0.x each kind of change raises one number less, for the platform and the spec', () => {
	const zero = (made) => ({
		...made,
		platform: '0.1.0',
		spec: '0.1.0',
		lastChangeForThemes: '0.1.0',
	})
	for (const [bump, platform] of [
		['patch', '0.1.1'],
		['minor', '0.1.1'],
		['major', '0.2.0'],
	])
		assert.deepEqual(released(zero(record()), record(), { bump }), {
			platform,
			spec: '0.1.0',
			lastChangeForThemes: '0.1.0',
		})
	assert.deepEqual(
		released(zero(record()), record({ names: { class: ['sf-card', 'sf-new', 'sf-old'] } }), {
			bump: 'patch',
		}),
		{ platform: '0.1.1', spec: '0.1.1', lastChangeForThemes: '0.1.0' },
	)
	// A name goes without being deprecated first.
	assert.deepEqual(
		released(zero(record()), record({ names: { class: ['sf-card'] } }), { bump: 'patch' }),
		{ platform: '0.2.0', spec: '0.2.0', lastChangeForThemes: '0.2.0' },
	)
	// A spec name goes by the spec's version, a platform name by the platform's.
	const launched = { ...record(), spec: '0.1.0' }
	assert.ok(
		'record'
			in nextRelease(launched, canUse(record({ names: { class: ['sf-card'] } })), {
				bump: 'patch',
			}),
	)
	assert.ok(
		'refused'
			in nextRelease(launched, canUse(record({ names: { unit: ['rem'] } })), {
				bump: 'patch',
			}),
	)
	// A format that takes something away begins at the lowered number.
	assert.deepEqual(
		released(zero(record()), record({ themeFileFormatHash: 'format-2' }), {
			bump: 'patch',
			format: 'takes-away',
			formatSince: '0.2.0',
		}),
		{ platform: '0.2.0', spec: '0.1.0', lastChangeForThemes: '0.2.0' },
	)
	// The spec package's own change, levelled by the maintainer, on the spec's 0.x.
	assert.deepEqual(
		released(zero(record({ specPackageHash: 'package-0' })), record(), {
			bump: 'patch',
			spec: 'takes-away',
		}),
		{ platform: '0.1.1', spec: '0.2.0', lastChangeForThemes: '0.1.0' },
	)
})

// ─── Pre-releases (T-299) ─────────────────────────────────────────────────

const at = (platform, made = record()) => ({ ...made, platform })

test('a pre-release is the next `-rc.N`, and a real release after one takes it to its own version', () => {
	// The kind of change asked: on 0.x a breaking change (major) raises the minor, a patch the patch.
	for (const [last, bump, rc, platform] of [
		['0.3.1', 'patch', true, '0.3.2-rc.1'],
		['0.3.1', 'major', true, '0.4.0-rc.1'],
		['0.4.0-rc.1', 'patch', true, '0.4.0-rc.2'],
		// 0.4.0 is the breaking change already.
		['0.4.0-rc.1', 'major', true, '0.4.0-rc.2'],
		['0.3.2-rc.1', 'major', true, '0.4.0-rc.1'],
		['0.4.0-rc.9', 'patch', true, '0.4.0-rc.10'],
		['0.4.0-rc.2', 'patch', false, '0.4.0'],
		['0.4.0-rc.2', 'major', false, '0.4.0'],
		['0.3.2-rc.1', 'major', false, '0.4.0'],
		['0.3.1', 'patch', false, '0.3.2'],
		['1.4.3', 'minor', true, '1.5.0-rc.1'],
		['1.5.0-rc.1', 'minor', true, '1.5.0-rc.2'],
		['1.5.0-rc.1', 'major', true, '2.0.0-rc.1'],
		['1.5.0-rc.1', 'patch', true, '1.5.0-rc.2'],
		['1.5.0-rc.1', 'patch', false, '1.5.0'],
		['1.5.0-rc.1', 'major', false, '2.0.0'],
	])
		assert.equal(
			released(at(last), record(), { bump, rc }).platform,
			platform,
			`${last}, ${bump}${rc ? ', a pre-release' : ''}`,
		)
})

test("a pre-release moves the spec's version to a pre-release too; a real release takes it to its own", () => {
	const added = record({ names: { class: ['sf-card', 'sf-new', 'sf-old'] } })
	assert.deepEqual(released(record(), added, { bump: 'patch', rc: true }), {
		platform: '1.5.0-rc.1',
		spec: '1.3.0-rc.1',
		lastChangeForThemes: '1.0.0',
	})
	const first = { ...added, platform: '1.5.0-rc.1', spec: '1.3.0-rc.1' }
	// Unchanged in the next pre-release, it stays; the real release ships no pre-release version.
	assert.equal(released(first, added, { bump: 'patch', rc: true }).spec, '1.3.0-rc.1')
	assert.deepEqual(released(first, added, { bump: 'patch' }), {
		platform: '1.5.0',
		spec: '1.3.0',
		lastChangeForThemes: '1.0.0',
	})
})

test('the last change for themes in a pre-release is its version, and stays after the real release', () => {
	const zero = { ...record(), platform: '0.1.0', spec: '0.1.0', lastChangeForThemes: '0.1.0' }
	const removed = record({ names: { class: ['sf-card'] } })
	assert.deepEqual(released(zero, removed, { bump: 'patch', rc: true }), {
		platform: '0.2.0-rc.1',
		spec: '0.2.0-rc.1',
		lastChangeForThemes: '0.2.0-rc.1',
	})
	const first = {
		...removed,
		platform: '0.2.0-rc.1',
		spec: '0.2.0-rc.1',
		lastChangeForThemes: '0.2.0-rc.1',
	}
	assert.deepEqual(released(first, removed, { bump: 'patch' }), {
		platform: '0.2.0',
		spec: '0.2.0',
		lastChangeForThemes: '0.2.0-rc.1',
	})
})

test('a Sitefreq version may be a pre-release in its one form, `-rc.N` from 1', () => {
	for (const [version, ok] of [
		['0.4.0-rc.1', true],
		['0.4.0-rc.12', true],
		['0.4.0-rc.0', false],
		['0.4.0-beta.1', false],
		['0.4.0-rc', false],
		['0.4.0-rc.1.2', false],
	]) {
		const read = releaseRecord.safeParse({ ...record(), platformThemes: {}, platform: version })
		assert.equal(read.success, ok, `the record's ${version}`)
		assert.equal(madeOnSitefreq(`>=${version}`), ok ? version : undefined, `>=${version}`)
	}
})

test("a composite token's part is the spec's: adding one moves the spec's version too", () => {
	const added = record({ names: { compositePart: ['shadow.blur', 'shadow.ring'] } })
	assert.deepEqual(
		released(record({ names: { compositePart: ['shadow.blur'] } }), added, {
			bump: 'patch',
		}),
		{ platform: '1.5.0', spec: '1.3.0', lastChangeForThemes: '1.0.0' },
	)
})

test("a name of the platform's kinds moves the platform's version and the last change, never the spec's", () => {
	const added = record({ names: { unit: ['px', 'rem', 'em'] } })
	assert.deepEqual(released(record(), added, { bump: 'patch' }), {
		platform: '1.5.0',
		spec: '1.2.0',
		lastChangeForThemes: '1.0.0',
	})
	const last = record({ deprecated: { unit: ['px'] } })
	assert.deepEqual(released(last, record({ names: { unit: ['rem'] } }), { bump: 'patch' }), {
		platform: '2.0.0',
		spec: '1.2.0',
		lastChangeForThemes: '2.0.0',
	})
})

test("a change to css-tree's rules needs the maintainer's word on whether it takes anything away", () => {
	const now = record({ grammar: { "<'color'>": '<color> | <named-color>' } })
	const next = nextRelease(record(), canUse(now), { bump: 'patch' })
	assert.ok('refused' in next)
	assert.match(next.refused.join('\n'), /css-tree's rules changed for <'color'>/)
	// css-tree's rules are the platform's: the spec stays.
	assert.deepEqual(released(record(), now, { bump: 'patch', grammar: 'adds' }), {
		platform: '1.5.0',
		spec: '1.2.0',
		lastChangeForThemes: '1.0.0',
	})
	assert.deepEqual(released(record(), now, { bump: 'patch', grammar: 'takes-away' }), {
		platform: '2.0.0',
		spec: '1.2.0',
		lastChangeForThemes: '2.0.0',
	})
})

test("a change to what a token or part holds needs the maintainer's word, and moves both versions", () => {
	const now = record({ valueTypes: { length: '<length-percentage>' } })
	const next = nextRelease(record(), canUse(now), { bump: 'patch' })
	assert.ok('refused' in next)
	assert.match(next.refused.join('\n'), /What length hold changed/)
	assert.deepEqual(released(record(), now, { bump: 'patch', valueTypes: 'adds' }), {
		platform: '1.5.0',
		spec: '1.3.0',
		lastChangeForThemes: '1.0.0',
	})
	assert.deepEqual(released(record(), now, { bump: 'patch', valueTypes: 'takes-away' }), {
		platform: '2.0.0',
		spec: '2.0.0',
		lastChangeForThemes: '2.0.0',
	})
	// One added comes with its name, which the release already levels.
	const added = record({ valueTypes: { '--sf-new': '<length>' } })
	assert.deepEqual(changesForThemes(record(), canUse(added)).valueTypes, [])
	// A composite token's part is the spec's too.
	const part = record({ valueTypes: { 'shadow.blur': '<length-percentage>' } })
	assert.equal(released(record(), part, { bump: 'patch', valueTypes: 'adds' }).spec, '1.3.0')
})

test("a word given for a change there isn't is refused", () => {
	for (const word of [
		{ grammar: 'takes-away' },
		{ format: 'adds' },
		{ valueTypes: 'takes-away' },
		{ spec: 'adds' },
	]) {
		const next = nextRelease(record(), canUse(record()), { bump: 'patch', ...word })
		assert.ok('refused' in next, JSON.stringify(word))
		assert.match(next.refused.join('\n'), /changed: leave it out/)
	}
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
		valueTypes: [],
		defaultsAdded: [],
		defaultsRemoved: [],
		placesStricter: [],
		placesLooser: [],
		format: false,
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

test("a change to the spec package needs the maintainer's word, and moves the spec's version alone", () => {
	const changed = { specPackageHash: 'package-2' }
	const next = nextRelease(record(), canUse(record()), { bump: 'patch', ...changed })
	assert.ok('refused' in next)
	assert.match(next.refused.join('\n'), /The spec package changed/)
	for (const [spec, raised] of [
		['takes-away', '2.0.0'],
		['adds', '1.3.0'],
		['neither', '1.2.1'],
	])
		assert.deepEqual(released(record(), record(), { bump: 'patch', ...changed, spec }), {
			platform: '1.4.3',
			spec: raised,
			lastChangeForThemes: '1.0.0',
		})
	// With a name the spec adds too, the higher level stands.
	const added = record({ names: { class: ['sf-card', 'sf-new', 'sf-old'] } })
	assert.equal(
		released(record(), added, { bump: 'patch', ...changed, spec: 'neither' }).spec,
		'1.3.0',
	)
	const recorded = nextRelease(record(), canUse(record()), {
		bump: 'patch',
		...changed,
		spec: 'neither',
	})
	assert.equal(recorded.record.specPackageHash, 'package-2')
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

// ─── The theme file's format ─────────────────────────────────────────────

test("a change to the theme file's format needs the maintainer's word on whether it takes anything away", () => {
	const now = record({ themeFileFormatHash: 'format-2' })
	const next = nextRelease(record(), canUse(now), { bump: 'patch' })
	assert.ok('refused' in next)
	assert.match(next.refused.join('\n'), /The theme file's format changed/)
	// The theme file's format is the platform's: the spec stays.
	assert.deepEqual(released(record(), now, { bump: 'patch', format: 'adds' }), {
		platform: '1.5.0',
		spec: '1.2.0',
		lastChangeForThemes: '1.0.0',
	})
	const takesAway = { bump: 'patch', format: 'takes-away' }
	assert.deepEqual(released(record(), now, { ...takesAway, formatSince: '2.0.0' }), {
		platform: '2.0.0',
		spec: '1.2.0',
		lastChangeForThemes: '2.0.0',
	})
	// Today's entry in the list of formats begins at another version.
	const unlisted = nextRelease(record(), canUse(now), { ...takesAway, formatSince: '1.0.0' })
	assert.ok('refused' in unlisted)
	assert.match(unlisted.refused.join('\n'), /begin it at 2\.0\.0, and add an entry/)
	// The last change rising for another reason, with the format the same.
	const stricter = record({ places: { color: 'ownContent' } })
	assert.equal(
		released(record(), stricter, { bump: 'patch', formatSince: '1.0.0' }).lastChangeForThemes,
		'2.0.0',
	)
	assert.deepEqual(describeChanges(changesForThemes(record(), canUse(now))), [
		"The theme file's format changed",
	])
})

test("the format's hash holds no list the record holds: a list changing alone is no format change", () => {
	const format = themeFileFormat()
	const enums = []
	JSON.stringify(format, (key, value) => {
		if (key === 'enum') enums.push(value)
		return value
	})
	// The format's own list, the separators, and no names, roles or named colours.
	assert.deepEqual(enums, [[',', '/', '+', '-', '*']])
	assert.doesNotMatch(JSON.stringify(format), /"deprecated"/)
})

// ─── The platform's own themes, on made-up files ─────────────────────────

const MAIN = '01000000-0000-7000-8000-0000000000aa'
const main = (more = {}) => ({
	engines: { sitefreq: '>=1.0.0' },
	id: MAIN,
	name: 'Main',
	class: 'theme-main',
	version: '1.0.0',
	author: 'sitefreq',
	parts: { fill: { label: 'Fill', type: '<color>', default: { token: '--sf-primary' } } },
	...more,
})
const child = (more = {}) => ({
	engines: { sitefreq: '>=1.0.0' },
	id: '01000000-0000-7000-8000-0000000000bb',
	name: 'Child',
	class: 'theme-child',
	version: '1.0.0',
	author: 'sitefreq',
	parent: { id: MAIN, versions: '^1.0.0' },
	parentParts: { fill: { value: { token: '--sf-danger' } } },
	...more,
})
const lastOf = async (files, lastChangeForThemes = '1.0.0') => ({
	lastChangeForThemes,
	platformThemes: await platformThemesOf(files),
})
// The versions and parent ranges a release gives the files, by name.
const releasedThemes = async (last, files, lastChangeForThemes = last.lastChangeForThemes) => {
	const next = await nextPlatformThemes(last, { lastChangeForThemes }, files)
	return Object.fromEntries(
		next.files.map(({ name, version, parent, engines }) => [
			name,
			{ version, engines: engines.sitefreq, ...(parent ? { parent: parent.versions } : {}) },
		]),
	)
}

test("a main theme's patch leaves its child alone", async () => {
	const last = await lastOf([main(), child()])
	const patched = main({ note: 'Changed.' })
	assert.deepEqual(await releasedThemes(last, [patched, child()]), {
		Main: { version: '1.0.1', engines: '>=1.0.0' },
		Child: { version: '1.0.0', engines: '>=1.0.0', parent: '^1.0.0' },
	})
})

test("a main theme's major rewrites its child's range and raises the child", async () => {
	const last = await lastOf([main(), child()])
	const major = main({ parts: { fill: { label: 'Fill', type: '<length>' } } })
	assert.deepEqual(await releasedThemes(last, [major, child()]), {
		Main: { version: '2.0.0', engines: '>=1.0.0' },
		Child: { version: '1.0.1', engines: '>=1.0.0', parent: '^2.0.0' },
	})
})

test("a child's own change writes `^` its parent's version", async () => {
	const last = await lastOf([main(), child()])
	const files = [main({ note: 'Changed.' }), child({ note: 'Changed too.' })]
	assert.deepEqual(await releasedThemes(last, files), {
		Main: { version: '1.0.1', engines: '>=1.0.0' },
		Child: { version: '1.0.1', engines: '>=1.0.0', parent: '^1.0.1' },
	})
})

test("a theme with no entry yet keeps its file's version", async () => {
	const files = [
		main({ version: '2.131.0' }),
		child({ parent: { id: MAIN, versions: '^2.131.0' } }),
	]
	assert.deepEqual(
		await releasedThemes({ lastChangeForThemes: '1.0.0', platformThemes: {} }, files),
		{
			Main: { version: '2.131.0', engines: '>=1.0.0' },
			Child: { version: '1.0.0', engines: '>=1.0.0', parent: '^2.131.0' },
		},
	)
	const next = await nextPlatformThemes(
		{ lastChangeForThemes: '1.0.0', platformThemes: {} },
		{ lastChangeForThemes: '1.0.0' },
		files,
	)
	assert.deepEqual(next.platformThemes, await platformThemesOf(files))
})

test('a rising last change for themes is written in `engines` first, a patch of each theme', async () => {
	const last = await lastOf([main(), child()])
	assert.deepEqual(await releasedThemes(last, [main(), child()], '2.0.0'), {
		Main: { version: '1.0.1', engines: '>=2.0.0' },
		Child: { version: '1.0.1', engines: '>=2.0.0', parent: '^1.0.1' },
	})
})

test('an edit to a platform theme fails the record until a release', async () => {
	const [{ file: root }] = platformThemeFiles()
	const last = await lastOf([root])
	const edited = { ...root, note: `${root.note} Changed.` }
	assert.notDeepEqual(await platformThemesOf([edited]), last.platformThemes)
	const next = await nextPlatformThemes(last, last, [edited])
	assert.deepEqual(await platformThemesOf(next.files), next.platformThemes)
	assert.equal(next.files[0].version, semver.inc(root.version, 'patch'))
})
