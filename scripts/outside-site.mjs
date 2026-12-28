// Makes a copy of test-site outside the repo that installs the packed archives (`pnpm
// sitefreq:pack`) as a site installs a release, for the outside-site check (CONTRIBUTING.md,
// "The outside-site check"). Usage: node scripts/outside-site.mjs <folder>, then `pnpm install`
// in it. No lockfile: the check gets what a new site would get that day. It copies test-site's
// files as they are on disk, but only those git tracks: add a new one first.
import { execFileSync } from 'node:child_process'
import {
	cpSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const folder = process.argv[2] && resolve(process.argv[2])
if (!folder) throw new Error('Usage: node scripts/outside-site.mjs <folder>')
// Within a pnpm workspace, this repo or another, pnpm would install the copy as part of it.
for (let above = folder; above !== dirname(above); above = dirname(above))
	if (existsSync(join(above, 'pnpm-workspace.yaml')))
		throw new Error(
			`${folder} is within the pnpm workspace ${above}; the copy must be outside it`,
		)

// Emptied first, as pnpm doesn't recheck a `file:` archive it has already installed; but only a
// copy this made, so a mistyped folder is never deleted.
if (existsSync(folder)) {
	const copy = join(folder, 'package.json')
	const earlierCopy =
		existsSync(join(folder, 'archives'))
		&& existsSync(copy)
		&& JSON.parse(readFileSync(copy, 'utf8')).name === 'test-site'
	if (!earlierCopy && readdirSync(folder).length > 0)
		throw new Error(`${folder} holds something other than an earlier copy: give a new folder`)
	rmSync(folder, { recursive: true })
}
mkdirSync(join(folder, 'archives'), { recursive: true })

const tracked = execFileSync('git', ['ls-files', 'test-site'], { cwd: root, encoding: 'utf8' })
	.split('\n')
	.filter(Boolean)
for (const file of tracked) {
	mkdirSync(dirname(join(folder, relative('test-site', file))), { recursive: true })
	cpSync(join(root, file), join(folder, relative('test-site', file)))
}

// Each archive by its package's name, read from the archive's file name as pnpm writes it
// (@sitefreq/client 0.1.0 → sitefreq-client-0.1.0.tgz).
const archives = new Map()
for (const file of readdirSync(join(root, 'packed')).filter((f) => f.endsWith('.tgz'))) {
	const name = /^sitefreq-(.+)-\d+\.\d+\.\d+.*\.tgz$/.exec(file)?.[1]
	if (!name) throw new Error(`Not a packed archive: packed/${file}`)
	cpSync(join(root, 'packed', file), join(folder, 'archives', file))
	archives.set(`@sitefreq/${name}`, `file:./archives/${file}`)
}

const site = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
for (const deps of [site.dependencies, site.devDependencies])
	for (const name of Object.keys(deps).filter((n) => deps[n].startsWith('workspace:'))) {
		if (!archives.has(name)) throw new Error(`No packed archive for ${name}`)
		deps[name] = archives.get(name)
	}
const repo = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
site.packageManager = repo.packageManager
site.pnpm = {
	// Pack writes exact versions between our packages: the archives, not what npm may already hold
	// under the same version.
	overrides: Object.fromEntries(archives),
	// The build scripts a site's install has to approve.
	onlyBuiltDependencies: ['esbuild', 'vue-demi', 'workerd'],
}
writeFileSync(join(folder, 'package.json'), `${JSON.stringify(site, null, '\t')}\n`)
console.log(`test-site copied to ${folder}, with ${archives.size} archives`)
