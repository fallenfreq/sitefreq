// Type-checks the packages touched by staged files and every package that depends on them
// (pre-commit), or every package with --all (CI, after it builds). Each package's `type-check`
// script does the checking; pnpm's graph, from each package's dependencies, says which depend on
// which. Builds themselves don't type-check.
//
// Packages read the api's built type files (dist/), so the packages with a `compile` script build
// first: a change to the api is then checked against what uses it.
import { execFileSync, spawnSync } from 'node:child_process'
import { relative, resolve, sep } from 'node:path'

const root = resolve(import.meta.dirname, '..')

// What decides every package's check: the root's TypeScript, and what's installed (a library's
// version, or a patch to it, can change its types). The shared settings are a package
// (@sitefreq/tsconfig), so pnpm's graph finds what uses them.
const FOR_EVERY_PACKAGE = /^(package\.json|pnpm-(workspace|lock)\.yaml|patches\/.*)$/

function stagedFiles() {
	return execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR'], {
		cwd: root,
		encoding: 'utf8',
	})
		.split('\n')
		.filter(
			(f) =>
				/\.(ts|mts|vue|js|mjs)$/.test(f)
				|| /(^|\/)(tsconfig[^/]*|package)\.json$/.test(f)
				|| FOR_EVERY_PACKAGE.test(f),
		)
}

// The folders of the packages the files are in, or null for every package.
function changedPackages(files) {
	if (files.some((f) => FOR_EVERY_PACKAGE.test(f))) return null
	const listed = execFileSync('pnpm', ['ls', '--recursive', '--depth', '-1', '--json'], {
		cwd: root,
		encoding: 'utf8',
	})
	const folders = JSON.parse(listed)
		.map(({ path }) => relative(root, path).split(sep).join('/'))
		.filter((folder) => folder !== '')
	const changed = new Set()
	for (const file of files) {
		const folder = folders.find((f) => file.startsWith(`${f}/`))
		if (folder) changed.add(folder)
	}
	return [...changed]
}

const changed = process.argv.includes('--all') ? null : changedPackages(stagedFiles())
if (changed?.length === 0) process.exit(0)
const selection = changed
	? changed.flatMap((folder) => ['--filter', `...{./${folder}}`])
	: ['--recursive']
const compiled = spawnSync('pnpm', ['--recursive', '--if-present', 'compile'], {
	cwd: root,
	stdio: 'inherit',
})
if (compiled.status !== 0) process.exit(compiled.status ?? 1)
const result = spawnSync(
	'pnpm',
	[...selection, '--no-bail', '--aggregate-output', '--reporter=append-only', 'type-check'],
	{ cwd: root, stdio: 'inherit' },
)
process.exit(result.status ?? 1)
