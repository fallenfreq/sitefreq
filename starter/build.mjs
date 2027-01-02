// Puts the starter together (README.md): test-site's files every site has alike, the starter's own
// (files/), and a package.json of the starter's own with test-site's dependencies, Sitefreq's at
// the repo's version. Usage: node starter/build.mjs <folder> [--archives], where --archives installs
// the packed archives (`pnpm sitefreq:pack`) in place of that version, for the checks. It refuses
// while the starter's sources disagree with test-site's (starterProblems), which `pnpm test` runs too.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { freshOutsideFolder, useArchives } from '../scripts/outsideFolder.mjs'

const root = resolve(import.meta.dirname, '..')
const testSite = join(root, 'test-site')
const own = join(import.meta.dirname, 'files')

/** test-site's files a new site has as they are. */
export const TAKEN = [
	'index.html',
	'env.d.ts',
	'vite.config.ts',
	'drizzle.config.ts',
	'eslint.config.js',
	'tsconfig.json',
	'tsconfig.app.json',
	'tsconfig.server.json',
	'public/favicon.svg',
	'test/server.test.mjs',
]

/** test-site's files a new site hasn't: its examples (docs/sites.md points to them), what the
 * platform's checks run on, and its dev environment. A folder ends in `/`. */
export const LEFT_OUT = [
	'.dev.vars.dev.example',
	'checksData.sql',
	'migrations/',
	'platformBuild.test-d.ts',
	'server/calls.ts',
	'server/platformTypes.test-d.ts',
	'server/schemas/',
	'src/components/',
	'src/platformTypes.test-d.ts',
	'src/settings.ts',
	'src/trpc.ts',
	'src/views/',
	'test/notes.test.mjs',
	'test/themes.test.mjs',
	'themes/',
]

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' })
const filesIn = (folder) => git('ls-files', folder).split('\n').filter(Boolean)

// What a Worker's settings bind and run on, by kind, to compare two of them.
const bindingsOf = (config) => ({
	compatibility: [config.compatibility_date, ...config.compatibility_flags],
	assets: config.assets?.binding,
	databases: config.d1_databases.map((d) => d.binding),
	kv: config.kv_namespaces.map((kv) => kv.binding),
	limiters: config.ratelimits.map((r) => [r.name, r.simple.limit, r.simple.period]),
	queues: (config.queues.consumers ?? []).length,
	email: config.send_email.map((e) => e.name),
})

/** Where the starter's sources disagree with test-site's: a tracked test-site file neither taken,
 * replaced by one of the starter's own nor left out; a taken or left-out one that isn't there; or
 * the starter's Wrangler settings binding or running on other than test-site's top level does. */
export function starterProblems() {
	const problems = []
	const tracked = filesIn('test-site').map((file) => file.slice('test-site/'.length))
	const ownFiles = new Set(
		filesIn('starter/files').map((file) => file.slice('starter/files/'.length)),
	)
	const leftOut = (file) =>
		LEFT_OUT.some((entry) => (entry.endsWith('/') ? file.startsWith(entry) : file === entry))
	for (const file of tracked)
		if (!TAKEN.includes(file) && !ownFiles.has(file) && !leftOut(file))
			problems.push(
				`test-site/${file} is neither taken, the starter's own nor left out (starter/build.mjs)`,
			)
	for (const entry of [...TAKEN, ...LEFT_OUT])
		if (
			!tracked.some((file) => (entry.endsWith('/') ? file.startsWith(entry) : file === entry))
		)
			problems.push(`test-site/${entry} is named in starter/build.mjs but test-site has none`)
	// Wrangler's own reading of each, from test-site's installed Wrangler.
	const { unstable_readConfig } = createRequire(join(testSite, 'package.json'))('wrangler')
	const read = (file) => bindingsOf(unstable_readConfig({ config: file }, { hideWarnings: true }))
	const starter = JSON.stringify(read(join(own, 'wrangler.toml')))
	const template = JSON.stringify(read(join(testSite, 'wrangler.toml')))
	if (starter !== template)
		problems.push(
			`starter/files/wrangler.toml binds or runs on ${starter}, test-site's ${template}`,
		)
	return problems
}

/** Puts the starter together in `folder`, outside any pnpm workspace. */
export function buildStarter(folder, { archives = false } = {}) {
	const problems = starterProblems()
	if (problems.length > 0)
		throw new Error(`The starter can't be put together:\n- ${problems.join('\n- ')}`)
	freshOutsideFolder(folder, (earlier) => {
		const copy = join(earlier, 'package.json')
		return existsSync(copy) && JSON.parse(readFileSync(copy, 'utf8')).name === 'sitefreq-site'
	})
	for (const file of TAKEN) {
		mkdirSync(dirname(join(folder, file)), { recursive: true })
		cpSync(join(testSite, file), join(folder, file))
	}
	for (const file of filesIn('starter/files').map((f) => f.slice('starter/files/'.length))) {
		mkdirSync(dirname(join(folder, file)), { recursive: true })
		cpSync(join(own, file), join(folder, file))
	}
	const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
	const template = JSON.parse(readFileSync(join(testSite, 'package.json'), 'utf8'))
	const released = (deps) =>
		Object.fromEntries(
			Object.entries(deps).map(([name, range]) => [
				name,
				range.startsWith('workspace:') ? version : range,
			]),
		)
	const site = {
		...JSON.parse(readFileSync(join(own, 'package.json'), 'utf8')),
		dependencies: released(template.dependencies),
		devDependencies: released(template.devDependencies),
	}
	if (archives) useArchives(folder, site)
	writeFileSync(join(folder, 'package.json'), `${JSON.stringify(site, null, '\t')}\n`)
}

if (import.meta.main) {
	const folder = process.argv[2] && resolve(process.argv[2])
	if (!folder) throw new Error('Usage: node starter/build.mjs <folder> [--archives]')
	buildStarter(folder, { archives: process.argv.includes('--archives') })
	console.log(`The starter is in ${folder}`)
}
