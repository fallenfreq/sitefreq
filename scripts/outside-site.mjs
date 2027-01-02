// Makes a copy of test-site outside the repo that installs the packed archives (`pnpm
// sitefreq:pack`) as a site installs a release, for the outside-site check (CONTRIBUTING.md,
// "The outside-site check"). Usage: node scripts/outside-site.mjs <folder>, then `pnpm install`
// in it. No lockfile: the check gets what a new site would get that day. It copies test-site's
// files as they are on disk, but only those git tracks: add a new one first.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { freshOutsideFolder, useArchives } from './outsideFolder.mjs'

const root = resolve(import.meta.dirname, '..')
const folder = process.argv[2] && resolve(process.argv[2])
if (!folder) throw new Error('Usage: node scripts/outside-site.mjs <folder>')

freshOutsideFolder(folder, (earlier) => {
	const copy = join(earlier, 'package.json')
	return (
		existsSync(join(earlier, 'archives'))
		&& existsSync(copy)
		&& JSON.parse(readFileSync(copy, 'utf8')).name === 'test-site'
	)
})

const tracked = execFileSync('git', ['ls-files', 'test-site'], { cwd: root, encoding: 'utf8' })
	.split('\n')
	.filter(Boolean)
for (const file of tracked) {
	mkdirSync(dirname(join(folder, relative('test-site', file))), { recursive: true })
	cpSync(join(root, file), join(folder, relative('test-site', file)))
}

const site = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
const archives = useArchives(folder, site)
const repo = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
site.packageManager = repo.packageManager
// The build scripts a site's install has to approve.
site.pnpm = { onlyBuiltDependencies: ['esbuild', 'vue-demi', 'workerd'] }
writeFileSync(join(folder, 'package.json'), `${JSON.stringify(site, null, '\t')}\n`)
console.log(`test-site copied to ${folder}, with ${archives} archives`)
