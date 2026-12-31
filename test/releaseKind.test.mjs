// From the repo's root: pnpm test. A release's kind of change, read from the commit
// messages since the last real release (T-339), and the last releases, read from the record's history:
// the repo's history, which checks.yml fetches whole.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { kindOf, lastReleases, RECORD } from '../scripts/releaseKind.mjs'

const REPO = fileURLToPath(new URL('..', import.meta.url))

test('a breaking change is a major, by `!` on any type or a footer; a feat a minor; else a patch', async () => {
	for (const [messages, kind] of [
		[['fix: a', 'docs: b', 'chore: release Sitefreq 0.8.6'], 'patch'],
		[['fix: a', 'feat(api): b'], 'minor'],
		[['feat: a', 'fix!: b'], 'major'],
		[['refactor(client)!: a'], 'major'],
		[['feat: a\n\nBREAKING CHANGE: the old name is gone'], 'major'],
		[['feat: a\n\nBREAKING-CHANGE: the old name is gone'], 'major'],
		[['feat!: a', 'feat: b'], 'major'],
	])
		assert.deepEqual(await kindOf(messages, REPO), { kind }, messages.join(' | '))
})

test("a message whose kind its words don't say is given back, every one, for an explicit kind", async () => {
	assert.deepEqual(
		await kindOf(
			[
				'feat: a',
				'Revert "feat: a"\n\nThis reverts commit 1234.',
				'revert: fix: b',
				'Fixed it',
			],
			REPO,
		),
		{ unreadable: ['Revert "feat: a"', 'revert: fix: b', 'Fixed it'] },
	)
})

test('the last releases are the newest commits changing the platform version, a real one for the last real', () => {
	const { last, lastReal } = lastReleases(REPO)
	const platformAt = (commit) =>
		JSON.parse(
			execFileSync('git', ['show', `${commit}:${RECORD}`], { cwd: REPO, encoding: 'utf8' }),
		).platform
	assert.doesNotMatch(platformAt(lastReal), /-rc\./)
	const newest = execFileSync(
		'git',
		['log', '-1', '--format=%H', '-G', '^\t"platform": ', '--', RECORD],
		{
			cwd: REPO,
			encoding: 'utf8',
		},
	).trim()
	assert.equal(last, newest)
	const between = execFileSync('git', ['rev-list', `${lastReal}..${last}`, '--', RECORD], {
		cwd: REPO,
		encoding: 'utf8',
	})
		.split('\n')
		.filter(Boolean)
	for (const commit of between) assert.match(platformAt(commit), /-rc\./)
})
