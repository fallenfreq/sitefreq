// From api/: pnpm test, which builds dist/ first. What a theme's children and pages rely on, and how
// far its version rises with each change (T-204's rules), on made-up releases.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { interfaceChange, releaseLevel, themeInterfaceOf } from '../dist/domain/themeInterface.js'
import { themeReleaseOf } from '../dist/domain/themeRelease.js'
import { engines } from './themeFiles.mjs'

const part = (more = {}) => ({ type: '<color>', passesDown: false, workedOut: false, ...more })
const release = ({ fileHash = 'a', ...more } = {}) => ({
	fileHash,
	interface: {
		class: 'theme-main',
		parts: { fill: part(), ring: part({ type: '<length>' }) },
		madeProperties: ['border-width'],
		...more,
	},
})
const withParts = (parts) => release({ fileHash: 'b', parts })
const levelTo = (after) => releaseLevel(release(), after)

test('a part removed is a major', () => {
	assert.equal(levelTo(withParts({ fill: part() })), 'major')
})

test('a part renamed is a major: a removal and an addition', () => {
	assert.equal(levelTo(withParts({ fill: part(), edge: part({ type: '<length>' }) })), 'major')
})

test("a part's type changed is a major", () => {
	assert.equal(
		levelTo(withParts({ fill: part({ type: '<length>' }), ring: part({ type: '<length>' }) })),
		'major',
	)
})

test("a part's passing down changed is a major", () => {
	assert.equal(
		levelTo(withParts({ fill: part({ passesDown: true }), ring: part({ type: '<length>' }) })),
		'major',
	)
})

test('a part changed between a default and a formula is a major', () => {
	assert.equal(
		levelTo(withParts({ fill: part({ workedOut: true }), ring: part({ type: '<length>' }) })),
		'major',
	)
})

test('a made property removed is a major', () => {
	assert.equal(levelTo(release({ fileHash: 'b', madeProperties: [] })), 'major')
})

test("the theme's class changed is a major", () => {
	assert.equal(levelTo(release({ fileHash: 'b', class: 'theme-other' })), 'major')
	const {
		interface: { class: _, ...classless },
	} = release()
	assert.equal(levelTo({ fileHash: 'b', interface: classless }), 'major')
})

test('a part added is a minor', () => {
	const { parts } = release().interface
	assert.equal(levelTo(withParts({ ...parts, edge: part() })), 'minor')
	// A name every object has already.
	assert.equal(levelTo(withParts({ ...parts, constructor: part() })), 'minor')
})

test('a made property added is a minor', () => {
	assert.equal(
		levelTo(release({ fileHash: 'b', madeProperties: ['border-width', 'color'] })),
		'minor',
	)
})

test('anything else that changes the file hash is a patch', () => {
	assert.equal(levelTo(release({ fileHash: 'b' })), 'patch')
})

test('the same file hash is no release', () => {
	assert.equal(levelTo(release()), 'none')
})

test('an interface the same is neither a major nor a minor, whatever else changed', () => {
	assert.equal(interfaceChange(release().interface, release().interface), 'neither')
})

test("a release's interface: its class, its parts by name, and the properties it makes, sorted", async () => {
	const { pieces } = await themeReleaseOf({
		engines,
		colorScheme: 'light',
		id: '01000000-0000-7000-8000-0000000000aa',
		name: 'Main',
		class: 'theme-main',
		version: '1.0.0',
		parts: {
			ring: { label: 'Ring', type: '<length>', passesDown: true },
			fill: { label: 'Fill', type: '<color>', formula: { token: '--sf-primary' } },
		},
		madeProperties: {
			width: { value: { part: 'ring' } },
			color: { value: { part: 'fill' } },
		},
	})
	assert.deepEqual(themeInterfaceOf(pieces), {
		class: 'theme-main',
		parts: {
			fill: { type: '<color>', passesDown: false, workedOut: true },
			ring: { type: '<length>', passesDown: true, workedOut: false },
		},
		madeProperties: ['color', 'width'],
	})
})
