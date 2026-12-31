// What a release (`pnpm release`, T-339) is made from: the last releases, read from the record's
// history, and the kind of change in the commits since, read from their messages by commitlint's own
// parser and settings, so a message CI accepts is one this reads.
import load from '@commitlint/load'
import parse from '@commitlint/parse'
import { execFileSync } from 'node:child_process'

export const RECORD = 'api/last-release.json'

// A pre-release's one form (T-299), as scripts/publish.mjs reads it.
const PRE_RELEASE = /-rc\.\d+$/

const git = (repo, ...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' })

/** The kind of change in these commit messages: a breaking change (`!` on any type, or a
 * `BREAKING CHANGE` footer, which the parser gives as a note) is a major, a `feat` a minor, anything
 * else a patch. A message with no type the parser reads, or a revert, can't be judged from its words:
 * those are given back instead (`{ unreadable }`), for an explicit kind. */
export async function kindOf(messages, repo) {
	const { parserPreset } = await load({}, { cwd: repo })
	let kind = 'patch'
	const unreadable = []
	for (const message of messages) {
		const { type, notes, header } = await parse(message, undefined, parserPreset?.parserOpts)
		if (!type || type === 'revert') unreadable.push(header ?? message.split('\n')[0])
		else if (notes.length > 0) kind = 'major'
		else if (type === 'feat' && kind === 'patch') kind = 'minor'
	}
	return unreadable.length > 0 ? { unreadable } : { kind }
}

/** The last release's commit, of either kind, and the last real release's: the commits that changed
 * the record's platform version, which only a release does, newest first. */
export function lastReleases(repo) {
	const commits = git(repo, 'log', '--format=%H', '-G', '^\t"platform": ', '--', RECORD)
		.split('\n')
		.filter(Boolean)
	for (const commit of commits)
		if (!PRE_RELEASE.test(recordAt(repo, commit).platform))
			return { last: commits[0], lastReal: commit }
	throw new Error(`No commit in ${RECORD}'s history makes a real release`)
}

/** The record as `commit` has it, its text and what it says. */
export function recordAt(repo, commit) {
	const text = git(repo, 'show', `${commit}:${RECORD}`)
	return { text, platform: JSON.parse(text).platform }
}

/** Each commit message since `from`, oldest first. */
export function messagesSince(repo, from) {
	return git(repo, 'log', '--reverse', '--format=%B%x00', `${from}..HEAD`)
		.split('\0')
		.map((message) => message.trim())
		.filter(Boolean)
}

/** The files changed since `from`, committed or not, but for tickets, which aren't released. */
export function releasedFilesSince(repo, from) {
	return git(repo, 'diff', '--name-only', from, '--', '.', ':(exclude)tickets/**')
		.split('\n')
		.filter(Boolean)
}
