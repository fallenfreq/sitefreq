// Cloudflare's side of a site's deploy (docs/hosting.md, "The Worker"): Wrangler, the Worker's
// addresses and secrets read from Cloudflare's API, and the failed-build subscription. Build-time
// code, so here beside the command rather than in src/providers/, which the Worker runs. Nothing
// runs on import: the config is read when the host is made.
import { unstable_readConfig } from 'wrangler'
import { z } from 'zod'
import { STAGING_BRANCH } from '../../providers/cloudflareDeployments.js'
import { DATABASE, wrangler } from '../wrangler.js'
import { stop, type DeployHost } from './host.js'

// ─── Read from Cloudflare's answers (exported for the tests) ─────────────

/** One of the Worker's custom domains, as Cloudflare lists them. */
export const domainRecord = z.object({
	hostname: z.string(),
	zone_name: z.string(),
	enabled: z.boolean().optional(),
})
export type DomainRecord = z.infer<typeof domainRecord>

/**
 * The site's addresses: its custom domains, a domain that is its whole zone (example.com) before
 * one under it (www.example.com), then alphabetically; then its workers.dev address, if on. The first
 * is the site's own (the owner's rule, T-349). A domain turned off doesn't reach the site.
 */
export function siteAddresses(domains: readonly DomainRecord[], workersDev?: string): string[] {
	const own = domains
		.filter((domain) => domain.enabled !== false)
		.map(({ hostname, zone_name }) => ({ hostname, whole: hostname === zone_name }))
		.sort((a, b) =>
			a.whole === b.whole ? (a.hostname < b.hostname ? -1 : 1) : a.whole ? -1 : 1,
		)
		.map(({ hostname }) => `https://${hostname}`)
	return workersDev ? [...own, workersDev] : own
}

const apiAnswer = z.object({
	success: z.boolean(),
	// Some endpoints answer null for none (the domain records, 2027-01-01).
	errors: z
		.array(z.object({ code: z.number(), message: z.string() }))
		.nullable()
		.transform((errors) => errors ?? []),
	result: z.unknown(),
})
// How Cloudflare answered, for a message: its status and any errors it gave.
const howAnswered = (status: number, errors: readonly { code: number; message: string }[] = []) =>
	`HTTP ${status}${errors.length > 0 ? `: ${errors.map((error) => `${error.code} ${error.message}`).join('; ')}` : ''}`

/** An answer from Cloudflare's API: its HTTP status and its body, whatever it was. */
export interface Answer {
	status: number
	body: unknown
}
// Cloudflare's code for a Worker that doesn't exist: a site's first deploy, before its Worker is made.
const NO_SUCH_WORKER = 10007

/**
 * Whether the Worker's secrets, as Cloudflare answered, include `name`. False only when Cloudflare
 * plainly says so: its list lacks it, or the Worker isn't made yet. Any other answer throws, as a
 * secret made over an existing one leaves all that's sealed with it unopenable.
 */
export function hasSecretIn(name: string, { status, body }: Answer): boolean {
	const answer = apiAnswer.safeParse(body)
	if (answer.success) {
		const { success, errors, result } = answer.data
		if (status === 404 && !success && errors.some((error) => error.code === NO_SUCH_WORKER))
			return false
		const list = z.array(z.object({ name: z.string() })).safeParse(result)
		if (status === 200 && success && list.success)
			return list.data.some((secret) => secret.name === name)
	}
	throw new Error(
		`Cloudflare didn't say whether the site has its ${name} (${howAnswered(status, answer.data?.errors)}), so the deploy stops before changing anything.`,
	)
}

const subscriptions = z.array(
	z.object({
		source: z.object({ type: z.string(), worker_name: z.string().optional() }),
		events: z.array(z.string()),
	}),
)
/** Whether the queue's subscriptions (`wrangler queues subscription list --json`) have the Worker's failed builds. */
export function hasFailedBuildSubscription(list: unknown, workerName: string): boolean {
	return subscriptions
		.parse(list)
		.some(
			({ source, events }) =>
				source.type === 'workersBuilds.worker'
				&& source.worker_name === workerName
				&& events.includes('build.failed'),
		)
}

// ─── The host ────────────────────────────────────────────────────────────

// What Cloudflare's build gives the deploy (T-163, its trials); run by hand, the person sets them.
const buildSettings = z.object({
	WRANGLER_CI_OVERRIDE_NAME: z.string().optional(),
	CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
	CLOUDFLARE_API_TOKEN: z.string().optional(),
	CLOUDFLARE_API_BASE_URL: z.string().optional(),
	WORKERS_CI_BRANCH: z.string().optional(),
})

/** Cloudflare, for the site whose Wrangler config is in the folder it's run from. */
export function cloudflareHost(): DeployHost {
	const env = buildSettings.parse(process.env)
	// The site's own settings, live's: Wrangler's top level, over any environment its config has.
	// Chosen once, in Wrangler's own setting, for everything the deploy runs (the config read here,
	// Wrangler, the migrations and the stylesheet), so the checks ask about the Worker deployed; a
	// value set here wins over one in the site's .env too.
	process.env['CLOUDFLARE_ENV'] = ''
	const config = unstable_readConfig({}, { hideWarnings: true })
	// The Worker and the account Wrangler deploys to: Cloudflare's build names the Worker it builds
	// (which Wrangler takes over the config's), and Wrangler takes the config's account first.
	const workerName = env.WRANGLER_CI_OVERRIDE_NAME || config.name
	if (!workerName) stop("The site's Wrangler config names no Worker (`name`)")
	const accountId = config.account_id ?? env.CLOUDFLARE_ACCOUNT_ID
	const token = env.CLOUDFLARE_API_TOKEN
	const apiBase = env.CLOUDFLARE_API_BASE_URL || 'https://api.cloudflare.com/client/v4'

	// The platform's server takes every queue's messages as the failed deployments' (docs/hosting.md,
	// "Failed deployments"), so a site consumes one.
	const queues = (config.queues.consumers ?? []).map((consumer) => consumer.queue)
	if (queues.length > 1)
		stop(
			`The site's Wrangler config consumes ${queues.length} queues (${queues.join(', ')}): the platform's server takes every queue's messages as its failed deployments, so a site consumes one.`,
		)

	async function api(path: string): Promise<Answer> {
		if (!accountId || !token)
			stop(
				"The deploy reads the site from Cloudflare with the key and account the host's build has: CLOUDFLARE_API_TOKEN, and CLOUDFLARE_ACCOUNT_ID or `account_id` in its Wrangler config.",
			)
		const response = await fetch(`${apiBase}/accounts/${accountId}/${path}`, {
			headers: { Authorization: `Bearer ${token}` },
		})
		let body: unknown = null
		try {
			body = await response.json()
		} catch {
			// Below: an unreadable body reads as no answer.
		}
		return { status: response.status, body }
	}
	async function result<T extends z.ZodType>(path: string, shape: T): Promise<z.infer<T>> {
		const { status, body } = await api(path)
		const answer = apiAnswer.safeParse(body)
		const read =
			answer.success && answer.data.success ? shape.safeParse(answer.data.result) : null
		if (status !== 200 || !read?.success)
			stop(
				`Cloudflare didn't give the site's ${path.split('?')[0]} (${howAnswered(status, answer.data?.errors)}), so the deploy stops before changing anything.`,
			)
		return read.data
	}

	return {
		namedSettings: new Set(Object.keys(config.vars)),
		// The site's connection to its host (docs/hosting.md, "The site's key to its host").
		hostSettings: { CLOUDFLARE_WORKER_NAME: workerName },

		async addresses() {
			const domains = await result(
				`workers/domains/records?service=${encodeURIComponent(workerName)}&environment=production&per_page=100`,
				z.array(domainRecord),
			)
			// Wrangler's rule: workers.dev is on unless the config turns it off, or lists routes and doesn't
			// turn it on.
			const routes = config.routes ?? (config.route ? [config.route] : [])
			const onWorkersDev = config.workers_dev ?? routes.length === 0
			const subdomain = onWorkersDev
				? (await result('workers/subdomain', z.object({ subdomain: z.string() }))).subdomain
				: undefined
			return siteAddresses(
				domains,
				subdomain && `https://${workerName}.${subdomain}.workers.dev`,
			)
		},

		async hasSecret(name) {
			return hasSecretIn(
				name,
				await api(`workers/scripts/${encodeURIComponent(workerName)}/secrets`),
			)
		},

		applyMigrations() {
			wrangler(['d1', 'migrations', 'apply', DATABASE, '--remote'])
		},

		deploy(settings, secrets) {
			const args = ['deploy']
			for (const [name, value] of Object.entries(settings))
				args.push('--var', `${name}:${value}`)
			if (Object.keys(secrets).length === 0) {
				wrangler(args)
				return
			}
			// Piped in, as Wrangler's own help says: never in a file left behind or in the command's
			// arguments. Wrangler keeps the Worker's other secrets.
			wrangler([...args, '--secrets-file', '/dev/stdin'], {
				input: JSON.stringify(secrets),
				stdio: ['pipe', 'inherit', 'inherit'],
			})
		},

		afterDeploy() {
			const [queue] = queues
			if (!queue) {
				console.log(
					'The site\'s failed deployments aren\'t reported: its Wrangler config consumes no queue (docs/hosting.md, "Failed deployments").',
				)
				return
			}
			const listed = wrangler(['queues', 'subscription', 'list', queue, '--json'], {
				quiet: true,
			})
			if (hasFailedBuildSubscription(JSON.parse(listed.stdout.toString()), workerName)) return
			wrangler([
				'queues',
				'subscription',
				'create',
				queue,
				'--source',
				'workersBuilds.worker',
				'--worker-name',
				workerName,
				'--events',
				'build.failed',
				'--name',
				`${workerName}-failed-deployments`,
			])
			console.log(
				`The site's failed deployments are now reported, through the queue ${queue}.`,
			)
		},

		notStaging() {
			const branch = env.WORKERS_CI_BRANCH
			return branch === STAGING_BRANCH
				? undefined
				: `Only ${STAGING_BRANCH} has a staging copy, so this branch (${branch ?? 'none'}) deploys nothing (docs/hosting.md, "Staging").`
		},

		deployStaging() {
			// Wrangler's migrations command doesn't read the previews block: staging's database is in a
			// config of its own (docs/hosting.md, "Staging").
			wrangler([
				'd1',
				'migrations',
				'apply',
				DATABASE,
				'--remote',
				'--config',
				'wrangler.preview-migrations.toml',
			])
			wrangler(['preview', '--name', 'staging'])
		},
	}
}
