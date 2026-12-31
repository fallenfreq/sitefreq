// `pnpm land:release <auto|major|minor|patch> [--rc] [the release command's other words]`: the landing
// lane's step for a release (land.config.json, T-339), on the newest main. It refuses unless the lane
// is at main itself, so a release holds only what has landed (`pnpm land -- minor` from a branch with
// commits of its own is refused), when the record
// isn't the last release's as that release committed it (only a release writes it: a hand edit, as a
// conflict resolved by hand, would carry into the next release unseen), and when nothing but tickets
// changed since the last real release (for a pre-release, since the last release of either kind). For
// `auto` it works out the kind from the commit messages since the last real release: a pre-release
// already carries what it covered, so the kind comes out the same after one. Then it runs the release
// command (api/scripts/release.ts) with that kind, committing what it writes.
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
	kindOf,
	lastReleases,
	messagesSince,
	RECORD,
	recordAt,
	releasedFilesSince,
} from './releaseKind.mjs'

const REPO = fileURLToPath(new URL('..', import.meta.url))
const KINDS = new Set(['auto', 'major', 'minor', 'patch'])

const words = process.argv.slice(2)
const rc = words.includes('--rc')
const stop = (...lines) => {
	console.error(`No release:\n${lines.map((line) => `- ${line}`).join('\n')}`)
	process.exit(1)
}

const at = (ref) => execFileSync('git', ['rev-parse', ref], { cwd: REPO, encoding: 'utf8' }).trim()
if (at('HEAD') !== at('origin/main'))
	stop(
		"This holds commits main hasn't: land them first (pnpm land), then release from a checkout at main (pnpm release)",
	)

const { last, lastReal } = lastReleases(REPO)
if (readFileSync(new URL(`../${RECORD}`, import.meta.url), 'utf8') !== recordAt(REPO, last).text)
	stop(
		`${RECORD} isn't the record release ${last.slice(0, 8)} committed: only a release writes it`,
	)

const since = rc ? last : lastReal
if (releasedFilesSince(REPO, since).length === 0)
	stop(
		`Nothing but tickets changed since the last ${rc ? 'release' : 'real release'} (${since.slice(0, 8)})`,
	)

const kinds = words.filter((word) => KINDS.has(word))
if (kinds.length !== 1) stop(`Say one kind: ${[...KINDS].join(', ')}`)
let given = words
if (kinds[0] === 'auto') {
	const found = await kindOf(messagesSince(REPO, lastReal), REPO)
	if (found.unreadable)
		stop(
			"These commits' messages don't say their kind of change: give it (pnpm release -- <major|minor|patch>)",
			...found.unreadable,
		)
	console.log(`The commits since the last real release make it a ${found.kind}.`)
	given = words.map((word) => (word === 'auto' ? found.kind : word))
}

const { status } = spawnSync('pnpm', ['sitefreq:release', ...given, '--commit'], {
	cwd: REPO,
	stdio: 'inherit',
})
process.exit(status ?? 1)
