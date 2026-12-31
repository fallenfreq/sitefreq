// `pnpm release [-- --rc] [-- <major|minor|patch>] [the release command's other words]`: a release of
// everything on main (T-339), made by landing it (`pnpm land -- auto`), so it gets the browser checks
// and goes to npm only when they pass. Its step refuses a checkout with commits main hasn't
// (scripts/landRelease.mjs), so nothing unlanded rides along. The kind is worked out from the commit
// messages unless one is given.
import { spawnSync } from 'node:child_process'

const KINDS = new Set(['auto', 'major', 'minor', 'patch'])
const given = process.argv.slice(2).filter((word, at) => !(at === 0 && word === '--'))
const words = given.some((word) => KINDS.has(word)) ? given : ['auto', ...given]

const { status } = spawnSync('land', ['--', ...words], { stdio: 'inherit' })
process.exit(status ?? 1)
