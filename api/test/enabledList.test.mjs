// The changes to the list of themes that are on, and what its rules say of each (enabledList.ts), with
// no database. The rules as the server holds them: enabledThemes.test.mjs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
	isSameList,
	listChanges,
	listRefusal,
	madeMain,
	moved,
	newerRelease,
	newestFirst,
	switchedTo,
	turnedOff,
	turnedOn,
} from '../dist/domain/enabledList.js'

const main = (name, version) => ({
	themeId: name,
	version,
	name,
	activationClass: `theme-${name.toLowerCase()}`,
	parentThemeId: null,
	parentVersions: null,
})
const child = (name, version, parentThemeId, parentVersions) => ({
	...main(name, version),
	parentThemeId,
	parentVersions,
})
// Not in version order, as a site's releases come in none, with a 1.10.0 above a 1.9.0.
const RELEASES = [
	main('Root', '2.0.0'),
	main('Root', '2.10.0'),
	main('Root', '2.9.0'),
	main('Root', '3.0.0'),
	child('Dark', '1.0.0', 'Root', '^2.0.0'),
	child('Dark', '1.10.0', 'Root', '^2.10.0'),
	child('Dark', '1.9.0', 'Root', '^2.9.0'),
	main('Sea', '1.0.0'),
]
const on = (...themes) =>
	themes.map((theme) => {
		const [themeId, version] = theme.split(' ')
		return { themeId, version }
	})
const refusal = (list) => listRefusal(list, RELEASES)

test('a theme goes on last, at its newest release', () => {
	assert.deepEqual(turnedOn(on('Sea 1.0.0'), 'Root', RELEASES), on('Sea 1.0.0', 'Root 3.0.0'))
})

test("a child goes on at its newest release that works with its parent's", () => {
	for (const [root, dark] of [
		['Root 2.10.0', 'Dark 1.10.0'],
		['Root 2.9.0', 'Dark 1.9.0'],
		['Root 2.0.0', 'Dark 1.0.0'],
	])
		assert.deepEqual(turnedOn(on(root), 'Dark', RELEASES), on(root, dark))
})

test("a child whose parent is off, or on at a release it doesn't work with, can't go on", () => {
	assert.equal(
		refusal(turnedOn(on('Sea 1.0.0'), 'Dark', RELEASES)),
		'Dark is built on Root, which must be on, before it in the list',
	)
	assert.equal(
		refusal(turnedOn(on('Root 3.0.0'), 'Dark', RELEASES)),
		'Dark 1.10.0 works with Root ^2.10.0, not 3.0.0',
	)
})

test('a theme goes off with those built on it, and the last one on stays on', () => {
	const list = on('Root 2.0.0', 'Sea 1.0.0', 'Dark 1.0.0')
	assert.deepEqual(turnedOff(list, 'Root', RELEASES), on('Sea 1.0.0'))
	assert.deepEqual(turnedOff(list, 'Dark', RELEASES), on('Root 2.0.0', 'Sea 1.0.0'))
	assert.equal(
		refusal(turnedOff(on('Root 2.0.0', 'Dark 1.0.0'), 'Root', RELEASES)),
		'A site needs at least one theme on',
	)
})

test('a theme switched to another release keeps its place, and those built on it go with it', () => {
	const older = on('Root 2.9.0', 'Dark 1.9.0', 'Sea 1.0.0')
	const newer = on('Root 2.10.0', 'Dark 1.10.0', 'Sea 1.0.0')
	const [oldRoot] = older
	const [newRoot] = newer
	assert.deepEqual(switchedTo(older, newRoot, RELEASES), newer)
	assert.deepEqual(switchedTo(newer, oldRoot, RELEASES), older)
	assert.equal(refusal(newer), undefined)
})

test('going back leaves a theme built on it as it is, unless it does not work with the older one', () => {
	const [root] = on('Root 2.9.0')
	// Dark was put back to 1.0.0, which works with both.
	assert.deepEqual(
		switchedTo(on('Root 2.10.0', 'Dark 1.0.0'), root, RELEASES),
		on('Root 2.9.0', 'Dark 1.0.0'),
	)
	assert.deepEqual(
		switchedTo(on('Root 2.10.0', 'Dark 1.10.0'), root, RELEASES),
		on('Root 2.9.0', 'Dark 1.9.0'),
	)
})

test('one built on a theme goes off when none of its releases works with the new one', () => {
	const [root] = on('Root 3.0.0')
	assert.deepEqual(switchedTo(on('Root 2.10.0', 'Dark 1.10.0'), root, RELEASES), on('Root 3.0.0'))
})

test('a theme moves one place, never past the one it is built on, and not off the end', () => {
	const list = on('Root 2.0.0', 'Dark 1.0.0', 'Sea 1.0.0')
	const swapped = moved(list, 'Sea', -1)
	assert.deepEqual(swapped, on('Root 2.0.0', 'Sea 1.0.0', 'Dark 1.0.0'))
	assert.equal(refusal(swapped), undefined)
	assert.match(refusal(moved(list, 'Dark', -1)), /built on Root/)
	assert.deepEqual(moved(list, 'Root', -1), list)
	assert.deepEqual(moved(list, 'Sea', 1), list)
	assert.deepEqual(moved(list, 'Nobody', 1), list)
})

test('a theme made the main one goes first, turned on if it was off, and a child never can', () => {
	const list = on('Root 2.0.0', 'Dark 1.0.0')
	const seaFirst = on('Sea 1.0.0', 'Root 2.0.0', 'Dark 1.0.0')
	assert.deepEqual(madeMain(list, 'Sea', RELEASES), seaFirst)
	assert.deepEqual(madeMain([...list, ...on('Sea 1.0.0')], 'Sea', RELEASES), seaFirst)
	assert.equal(refusal(seaFirst), undefined)
	assert.match(refusal(madeMain(list, 'Dark', RELEASES)), /built on Root/)
})

test('a list naming a release that is not there is refused, and so is one too long to store', () => {
	assert.equal(refusal(on('Root 9.0.0')), "Root 9.0.0 isn't installed on this site")
	const many = Array.from({ length: 34 }, (_, i) => main(`T${i}`, '1.0.0'))
	assert.equal(listRefusal(many, many), 'At most 33 themes can be on')
	assert.equal(listRefusal(many.slice(1), many), undefined)
})

test('two lists are the same with the same themes at the same releases in the same order', () => {
	const list = on('Root 2.0.0', 'Dark 1.0.0')
	assert.equal(isSameList(list, on('Root 2.0.0', 'Dark 1.0.0')), true)
	for (const other of [
		on('Root 2.0.0'),
		on('Dark 1.0.0', 'Root 2.0.0'),
		on('Root 2.0.0', 'Dark 1.9.0'),
		on('Root 2.0.0', 'Dark 1.0.0', 'Sea 1.0.0'),
	])
		assert.equal(isSameList(list, other), false)
})

test('what a change does is said in words', () => {
	const changes = (from, to) => listChanges(from, to, RELEASES)
	const list = on('Root 2.9.0', 'Dark 1.9.0', 'Sea 1.0.0')
	assert.deepEqual(changes(list, list), [])
	assert.deepEqual(changes(list, on('Root 2.9.0', 'Sea 1.0.0')), ['Dark off'])
	assert.deepEqual(changes(on('Root 2.9.0'), on('Root 2.9.0', 'Sea 1.0.0')), ['Sea on'])
	assert.deepEqual(changes(list, on('Root 2.10.0', 'Dark 1.10.0', 'Sea 1.0.0')), [
		'Root updated to 2.10.0',
		'Dark updated to 1.10.0',
	])
	assert.deepEqual(changes(list, on('Root 2.0.0', 'Dark 1.0.0', 'Sea 1.0.0')), [
		'Root back to 2.0.0',
		'Dark back to 1.0.0',
	])
	assert.deepEqual(changes(list, on('Root 2.9.0', 'Sea 1.0.0', 'Dark 1.9.0')), ['a new order'])
	assert.deepEqual(changes(list, on('Sea 1.0.0', 'Root 2.9.0', 'Dark 1.9.0')), [
		'Sea the main theme',
	])
	// A theme gone from between two isn't a new order.
	assert.deepEqual(changes(on('Root 2.9.0', 'Sea 1.0.0'), on('Sea 1.0.0')), [
		'Root off',
		'Sea the main theme',
	])
})

test("a theme's releases come newest first, and only a newer one is an update", () => {
	assert.deepEqual(
		newestFirst('Root', RELEASES).map(({ version }) => version),
		['3.0.0', '2.10.0', '2.9.0', '2.0.0'],
	)
	const [root] = on('Root 2.9.0')
	const [newest] = on('Root 3.0.0')
	assert.equal(newerRelease(root, RELEASES)?.version, '3.0.0')
	assert.equal(newerRelease(newest, RELEASES), undefined)
	// Newer than any here, as after a rollback of Sitefreq.
	assert.equal(newerRelease({ ...newest, version: '3.1.0' }, RELEASES), undefined)
})
