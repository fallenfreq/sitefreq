// `pnpm sitefreq:publish [pnpm publish's options]`: publishes each of the platform's packages whose
// version npm hasn't got, under npm's tag for the platform's version: a pre-release (`-rc.N`, T-299)
// under `rc`, as Vue does, any other under `latest`. The choice is here, not in the publish workflow,
// so a publish by hand (CONTRIBUTING.md, "The first time") makes it too: pnpm always gives npm a tag,
// so npm's own refusal of an untagged pre-release never fires.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const tag = /-rc\.\d+$/.test(version) ? 'rc' : 'latest'
console.log(`Sitefreq ${version}: publishing under npm's ${tag} tag`)
execFileSync('pnpm', ['--recursive', 'publish', '--tag', tag, ...process.argv.slice(2)], {
	stdio: 'inherit',
})
