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
const npmView = (spec) => {
	try {
		// From outside the repo, as npm refuses a project whose devEngines names pnpm.
		return run('npm', ['view', spec, 'version', 'dist-tags.latest', '--json'], {
			cwd: tmpdir(),
			stdio: ['ignore', 'pipe', 'pipe'],
		})
	} catch {
		return undefined
	}
}

const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const template = JSON.parse(readFileSync(join(root, 'test-site/package.json'), 'utf8'))
const ours = Object.keys({ ...template.dependencies, ...template.devDependencies }).filter((name) =>
	name.startsWith('@sitefreq/'),
)

// npm can take minutes to show a new release (Payload's own workflow waits 10 minutes).
const shown = async () => {
	for (let attempt = 0; attempt < 60; attempt += 1) {
		if (ours.every((name) => npmView(`${name}@${version}`) !== undefined)) return true
		await setTimeout(10_000)
	}
	return false
}
if (!(await shown())) throw new Error(`npm doesn't show Sitefreq ${version} after 10 minutes`)
const latest = JSON.parse(npmView('@sitefreq/api') ?? '{}')['dist-tags.latest']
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
