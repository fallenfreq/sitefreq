// `pnpm release [-- --rc] [-- <major|minor|patch>] [the release command's other words]`: a release of
// everything on main (T-339), made by landing it (`pnpm land -- auto`), so it gets the browser checks
// and goes to npm only when they pass. Only from a checkout whose work is all on main already, so
// nothing unlanded rides along. The kind is worked out from the commit messages unless one is given
// (api/scripts/release.ts).
import { execFileSync, spawnSync } from 'node:child_process'

const KINDS = new Set(['auto', 'major', 'minor', 'patch'])
const given = process.argv.slice(2).filter((word, at) => !(at === 0 && word === '--'))
const words = given.some((word) => KINDS.has(word)) ? given : ['auto', ...given]

const git = (...args) => spawnSync('git', args, { encoding: 'utf8' })
execFileSync('git', ['fetch', '--quiet', 'origin'], { stdio: 'inherit' })
if (git('merge-base', '--is-ancestor', 'HEAD', 'origin/main').status !== 0) {
	console.error(
		"release: this checkout has commits main hasn't: land them first (pnpm land), or release from main",
	)
	process.exit(1)
}
const { status } = spawnSync('land', ['--', ...words], { stdio: 'inherit' })
process.exit(status ?? 1)
