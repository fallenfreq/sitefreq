// sitefreq-deploy [staging] — a site's deploy, run from its folder by the host's build
// (docs/hosting.md, "The Worker"):
//
//   sitefreq-deploy           live
//   sitefreq-deploy staging   staging (docs/hosting.md, "Staging")
//
// Live first checks, changing nothing: which settings to give (only those the site's config doesn't
// name) and whether the site has its session secret. Then the migrations, the code with those
// settings and any new secret, the stylesheet, and what the host needs after (Cloudflare: the
// failed-build subscription). Each step that fails stops the deploy, as the site's own line of
// commands did; the stylesheet's own rules say when it fails (src/node/stylesheet.ts).
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { cloudflareHost } from './cloudflare.js'
import { stop, type DeployHost } from './host.js'

// The platform's commands beside this one, by name from the site's folder, as the site's scripts
// run them; a failure stops the deploy with its own status.
function run(command: string, args: string[] = []): void {
	const { status, error } = spawnSync(command, args, { stdio: 'inherit' })
	if (status === 0) return
	if (error) console.error(error.message)
	process.exit(status ?? 1)
}

const word = process.argv[2]
if (word !== undefined && word !== 'staging')
	stop("Usage: sitefreq-deploy [staging], from the site's folder")

// The one line naming the host.
const host: DeployHost = cloudflareHost()

if (word === 'staging') {
	const why = host.notStaging()
	if (why) console.log(why)
	else {
		run('sitefreq-migrations')
		host.deployStaging()
	}
	process.exit(0)
}

// ─── Checks: nothing changes until they pass ─────────────────────────────

const settings: Record<string, string> = {}
const unnamed = (name: string) => !host.namedSettings.has(name)
// The site's addresses: every call to its server is refused from any other (docs/auth.md,
// "Settings"), and the first is its own, the sitemap's.
if (unnamed('APP_ORIGINS')) {
	const addresses = await host.addresses()
	if (addresses.length === 0)
		stop(
			'The host serves the site at no address yet, so every call to it would be refused: name its addresses as APP_ORIGINS in its settings (docs/hosting.md, "The Worker").',
		)
	settings['APP_ORIGINS'] = addresses.join(',')
}
for (const [name, value] of Object.entries(host.hostSettings))
	if (unnamed(name)) settings[name] = value

// The session secret, made once: every deploy after leaves it, as replacing it would leave all that's
// sealed with it unopenable (docs/auth.md, "Tokens at rest"). Never shown or logged.
// One in the site's `[vars]` counts too: Wrangler would put the new one over it.
const secrets: Record<string, string> = {}
const madeSecret = unnamed('SESSION_SECRET') && !(await host.hasSecret('SESSION_SECRET'))
if (madeSecret) secrets['SESSION_SECRET'] = randomBytes(32).toString('base64')

// ─── The deploy ──────────────────────────────────────────────────────────

for (const [name, value] of Object.entries(settings))
	console.log(`Giving the site ${name}=${value}`)
if (madeSecret)
	console.log('The site has no session secret yet: one is made and kept as its secret.')
run('sitefreq-migrations')
host.applyMigrations()
host.deploy(settings, secrets)
run('sitefreq-stylesheet', ['live'])
host.afterDeploy()
