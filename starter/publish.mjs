// `node starter/publish.mjs`, in the Publish workflow once a release is on npm: writes the starter
// (README.md) to the branch `starter`, which Cloudflare's Deploy button copies, with a lockfile made
// from npm. Only while this release is npm's `latest`, so a pre-release never writes it, nor a run
// of an older release done again. Before pushing, it installs the starter exactly as committed, builds
// it, and Wrangler checks it would deploy.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { buildStarter } from './build.mjs'

const root = resolve(import.meta.dirname, '..')
const BRANCH = 'starter'
// What the command printed, or nothing when its output is shown rather than taken.
const run = (command, args, options = {}) =>
	(
		execFileSync(command, args, {
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'inherit'],
			...options,
		}) ?? ''
	).trim()
// One field of what npm has for the spec, or nothing when npm has no such version.
const npmView = (spec, field) => {
	try {
		// From outside the repo, as npm refuses a project whose devEngines names pnpm.
		return JSON.parse(
			run('npm', ['view', spec, field, '--json'], {
				cwd: tmpdir(),
				stdio: ['ignore', 'pipe', 'pipe'],
			}),
		)
	} catch {
		return undefined
	}
}

const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
// The packages a release publishes, each at its own version, as pnpm lists the workspace.
const released = JSON.parse(
	run('pnpm', ['--recursive', 'list', '--depth', '-1', '--json'], { cwd: root }),
).filter((workspacePackage) => !workspacePackage.private)

// npm takes minutes to process a release (about 5 to list 0.10.4), and a tarball can answer 404 for
// minutes after npm lists its version (0.10.4's did, fine by about 9 minutes after publishing),
// which pnpm doesn't retry: so the wait is for every tarball to download.
const downloads = async (workspacePackage) => {
	const tarball = npmView(`${workspacePackage.name}@${workspacePackage.version}`, 'dist.tarball')
	if (tarball === undefined) return false
	const response = await fetch(tarball, { method: 'HEAD' }).catch(() => undefined)
	return response?.ok === true
}
// One package at a time, as `npm view` blocks anyway.
const allDownload = async () => {
	for (const workspacePackage of released) if (!(await downloads(workspacePackage))) return false
	return true
}
// By the clock, as each try takes seconds.
const ready = async () => {
	const deadline = Date.now() + 20 * 60_000
	while (Date.now() < deadline) {
		if (await allDownload()) return true
		await setTimeout(10_000)
	}
	return false
}
if (!(await ready()))
	throw new Error(`Sitefreq ${version}'s packages don't download after 20 minutes`)
const latest = npmView('@sitefreq/api', 'dist-tags.latest')
if (latest !== version) {
	console.log(`Sitefreq ${version} isn't npm's latest (${latest}): the starter stays as it is`)
	process.exit(0)
}

const workspace = mkdtempSync(join(process.env.RUNNER_TEMP ?? tmpdir(), 'starter-'))
const starter = join(workspace, 'starter')
buildStarter(starter)
run('pnpm', ['install', '--lockfile-only'], { cwd: starter, stdio: 'inherit' })

// The starter as committed, tried in a copy, so nothing it makes reaches the commit.
const tried = join(workspace, 'tried')
cpSync(starter, tried, { recursive: true })
for (const [command, ...args] of [
	['pnpm', 'install', '--frozen-lockfile'],
	['pnpm', 'build'],
	['pnpm', 'exec', 'wrangler', 'deploy', '--dry-run', '--outdir', join(workspace, 'bundle')],
])
	run(command, args, { cwd: tried, stdio: 'inherit' })

// One commit on the branch's last, holding exactly the starter's files, by git's own plumbing so
// the checkout is left as it is.
const git = (args, env = {}) => run('git', args, { cwd: root, env: { ...process.env, ...env } })
try {
	git(['fetch', '--quiet', 'origin', `+refs/heads/${BRANCH}:refs/remotes/origin/${BRANCH}`])
} catch {
	console.log(`No branch ${BRANCH} yet: this is its first commit`)
}
const index = { GIT_INDEX_FILE: join(workspace, 'index') }
const gitDir = git(['rev-parse', '--absolute-git-dir'])
run('git', ['--git-dir', gitDir, '--work-tree', starter, 'add', '--all'], {
	cwd: starter,
	env: { ...process.env, ...index },
})
const tree = git(['write-tree'], index)
const parent = (() => {
	try {
		return git(['rev-parse', '--verify', '--quiet', `origin/${BRANCH}`])
	} catch {
		return undefined
	}
})()
const bot = 'github-actions[bot]'
const commit = git(
	[
		'commit-tree',
		tree,
		...(parent ? ['-p', parent] : []),
		'-m',
		`The starter for Sitefreq ${version}`,
	],
	{
		GIT_AUTHOR_NAME: bot,
		GIT_AUTHOR_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com',
		GIT_COMMITTER_NAME: bot,
		GIT_COMMITTER_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com',
	},
)
git(['push', '--quiet', 'origin', `${commit}:refs/heads/${BRANCH}`])
console.log(`The starter for Sitefreq ${version} is on ${BRANCH} (${commit.slice(0, 8)})`)
