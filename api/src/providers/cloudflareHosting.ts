import { z } from 'zod'
import { type HostingProvider, KeyRefused } from '../hosting/provider.js'

// The only code that knows how a site connects to Cloudflare (docs/hosting.md, "The site's key to its
// host"): the key's page, its permissions, the settings and the call that checks a pasted key.

const API = 'https://api.cloudflare.com/client/v4'
const TIMEOUT_MS = 10 * 1000

// What the site asks of Cloudflare while it runs: its logs (the Logs page), and setting up
// Cloudflare's own email (the Email page). Ids from Cloudflare's list of permission groups
// (2027-01-01); the key page takes them as `read` or `edit`.
const PERMISSIONS = [
	{ key: '42ef6300d09f4177b9b2ca522c418847', type: 'read' }, // Observability Read
	{ key: '5df633d6b41c42bcaf5b4a62b9d14b64', type: 'edit' }, // Email Sending Edit
	{ key: 'e4589eb09e63436686cd64252a3aebeb', type: 'edit' }, // Email Routing Addresses Edit
]

const siteSettings = z.object({
	// Given by the deploy unless the site names it (docs/hosting.md, "The Worker").
	CLOUDFLARE_WORKER_NAME: z.string().min(1),
	// Staging's alone: its logs are marked with its preview's name; live's with none.
	CLOUDFLARE_PREVIEW_NAME: z.string().min(1).optional(),
})
const keySettings = z.object({
	CLOUDFLARE_RUNTIME_TOKEN: z.string().min(1).optional(),
	CLOUDFLARE_ACCOUNT_ID: z.string().min(1).optional(),
})

const stored = z.object({ token: z.string().min(1), accountId: z.string().min(1) })
const accountsAnswer = z.object({ result: z.array(z.object({ id: z.string().min(1) })) })

export interface CloudflareSite {
	workerName: string
	previewName: string | null
}
/** What a feature needs to ask Cloudflare about the site. */
export type CloudflareConnection = CloudflareSite & z.infer<typeof stored>

export const cloudflareHosting: HostingProvider<
	CloudflareSite,
	z.infer<typeof stored>,
	CloudflareConnection
> = {
	words: {
		host: 'Cloudflare',
		uses: "reading its logs, and sending email through Cloudflare once that's turned on",
		keySetting: 'CLOUDFLARE_RUNTIME_TOKEN',
	},

	site(env) {
		const settings = siteSettings.safeParse(env)
		if (!settings.success) return null
		const { CLOUDFLARE_WORKER_NAME: workerName, CLOUDFLARE_PREVIEW_NAME: previewName } =
			settings.data
		return { workerName, previewName: previewName ?? null }
	},

	fromHost(env, site) {
		const { CLOUDFLARE_RUNTIME_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: accountId } =
			keySettings.parse(env)
		if (token && accountId) return { connection: { ...site, token, accountId } }
		if (!token && !accountId) return null
		return { missing: [token ? 'CLOUDFLARE_ACCOUNT_ID' : 'CLOUDFLARE_RUNTIME_TOKEN'] }
	},

	stored,
	connectionOf: (site, key) => ({ ...site, ...key }),

	// The accounts the key reaches: an account's key reaches its one account (tried 2027-01-01), and a
	// working answer already says the key works.
	async connect(token) {
		const response = await fetch(`${API}/accounts`, {
			headers: { Authorization: `Bearer ${token}` },
			signal: AbortSignal.timeout(TIMEOUT_MS),
		})
		if (response.status === 401)
			throw new KeyRefused(
				"Cloudflare doesn't know this key: check it was copied whole, or make it again.",
			)
		if (response.status === 403)
			throw new KeyRefused('Cloudflare refused this key: make it again with the link.')
		if (!response.ok)
			throw new Error(
				`Cloudflare's accounts answered ${response.status}: ${await response.text()}`,
			)
		const accounts = accountsAnswer.parse(await response.json()).result
		const [account] = accounts
		if (!account || accounts.length > 1)
			throw new KeyRefused(
				`This key reaches ${accounts.length} Cloudflare accounts: make one for the site's account alone, with the link.`,
			)
		return { token, accountId: account.id }
	},

	// Cloudflare's list of keys shows their last four characters.
	keyEnd: ({ token }) => token.slice(-4),

	keyPage: ({ workerName }) =>
		'https://dash.cloudflare.com/?to=/:account/api-tokens'
		+ `&permissionGroupKeys=${encodeURIComponent(JSON.stringify(PERMISSIONS))}`
		+ `&name=${encodeURIComponent(`Sitefreq: ${workerName}`)}`,
}

/** Throws KeyRefused when Cloudflare refused the site's key to a feature's call: a 401 for a key it
 * doesn't know, a 403 for one not allowed, or for another account. */
export function refusedKey(response: Response): void {
	if (response.status === 401)
		throw new KeyRefused("Cloudflare doesn't know the site's key: it may have been deleted")
	if (response.status === 403)
		throw new KeyRefused(
			"Cloudflare refused the site's key: it lacks a permission the site uses, or is for another account",
		)
}
