// From api/: pnpm test, which builds dist/ first. A build's warnings (T-206): its findings grouped
// by theme, outcome, severity and cause, so many pieces with one cause are one line, each naming a few
// of its pieces and how many rules read a part, errors first (T-320); bounded whatever the themes hold.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildWarningMessage } from '../dist/domain/buildWarningMessage.js'
import { severityOf, storedWarnings, warningsOf } from '../dist/domain/buildWarnings.js'

const finding = (piece, cause = 'This release of Sitefreq has no unit furlong', more = {}) => ({
	themeId: 'trial',
	theme: 'Trial',
	piece,
	outcome: 'kept',
	severity: 'warning',
	cause,
	...more,
})

test('pieces with one cause are one warning, naming a few and counting the rest', () => {
	const warnings = warningsOf([
		...Array.from({ length: 12 }, (_, at) => finding(`the rule for .r${at}: its padding`)),
		finding('the token --sf-gone', 'This release of Sitefreq has no token --sf-gone'),
	])
	assert.deepEqual(warnings.more, 0)
	assert.deepEqual(warnings.list, [
		{
			themeId: 'trial',
			theme: 'Trial',
			outcome: 'kept',
			severity: 'warning',
			cause: 'This release of Sitefreq has no unit furlong',
			pieces: [
				'the rule for .r0: its padding',
				'the rule for .r1: its padding',
				'the rule for .r2: its padding',
			],
			more: 9,
		},
		{
			themeId: 'trial',
			theme: 'Trial',
			outcome: 'kept',
			severity: 'warning',
			cause: 'This release of Sitefreq has no token --sf-gone',
			pieces: ['the token --sf-gone'],
			more: 0,
		},
	])
	assert.equal(
		buildWarningMessage(warnings.list[0]),
		'Trial, the rule for .r0: its padding, the rule for .r1: its padding, the rule for .r2: its padding and 9 more: kept as stored. This release of Sitefreq has no unit furlong',
	)
})

test('a part names how many rules read it, never the rules', () => {
	const [warning] = warningsOf([
		finding("the part surface-color's default", 'It reads itself', { readBy: 14 }),
	]).list
	assert.deepEqual(warning.pieces, ["the part surface-color's default (14 rules read it)"])
})

test('warnings are stored up to 64 KB, whatever their text, and the rest counted', () => {
	// Every text at its longest, in characters that take three bytes each.
	const long = '✖'.repeat(1000)
	const causes = Array.from({ length: 200 }, (_, at) => `Cause ${at}: ${long}`)
	const findings = causes.flatMap((cause) =>
		[1, 2, 3, 4].map((piece) => ({ ...finding(`${piece} ${long}`, cause), theme: long })),
	)
	const warnings = warningsOf(findings)
	const bytes = new TextEncoder().encode(JSON.stringify(warnings)).length
	assert.ok(bytes <= 64_000, `${bytes} bytes`)
	assert.ok(warnings.list.length > 0)
	assert.equal(warnings.list.length + warnings.more, 200)
	assert.match(warnings.list.at(-1).cause, new RegExp(`^Cause ${warnings.list.length - 1}: `))
	assert.ok(warnings.list.every(({ cause }) => cause.length <= 300))
	assert.deepEqual(storedWarnings.parse(warnings), warnings)
})

test('the store refuses warnings over their size, as a faulty page could send', () => {
	const [warning] = warningsOf([finding('the token --sf-x')]).list
	assert.equal(
		storedWarnings.safeParse({ list: [{ ...warning, cause: 'x'.repeat(2_000_000) }], more: 0 })
			.success,
		false,
	)
	const many = Array.from({ length: 300 }, () => ({ ...warning, cause: 'x'.repeat(300) }))
	assert.equal(storedWarnings.safeParse({ list: many, more: 0 }).success, false)
})

test('what is lost is an error and a deprecated name a warning; a finding of any other outcome says which', () => {
	const of = (outcome, severity) => severityOf({ ...finding('a piece'), outcome, severity })
	assert.equal(of('leftOut'), 'error')
	assert.equal(of('neverWritten'), 'error')
	assert.equal(of('deprecated'), 'warning')
	for (const outcome of ['kept', 'advice'])
		for (const severity of ['error', 'warning']) assert.equal(of(outcome, severity), severity)
})

test('each warning keeps its severity, and errors are stored first, so the size limit drops warnings first', () => {
	const warnings = warningsOf([
		finding('the token --sf-a', 'Untidy'),
		finding('the token --sf-b', "Doesn't fit", { severity: 'error' }),
		{ ...finding('the token --sf-c', 'Gone'), outcome: 'leftOut', severity: undefined },
		finding('the token --sf-d', 'Untidy'),
	])
	assert.deepEqual(
		warnings.list.map(({ cause, severity, pieces }) => [cause, severity, pieces]),
		[
			["Doesn't fit", 'error', ['the token --sf-b']],
			['Gone', 'error', ['the token --sf-c']],
			['Untidy', 'warning', ['the token --sf-a', 'the token --sf-d']],
		],
	)
	assert.deepEqual(storedWarnings.parse(warnings), warnings)

	const long = 'x'.repeat(290)
	const many = Array.from({ length: 300 }, (_, at) =>
		finding(`the token --sf-w${at}`, `${at} ${long}`),
	)
	const capped = warningsOf([
		...many,
		finding('the token --sf-e', 'Broken', { severity: 'error' }),
	])
	assert.ok(capped.more > 0)
	assert.deepEqual(capped.list[0].cause, 'Broken')
})
