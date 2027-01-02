import { z } from 'zod'
import {
	type EmailSender,
	type EmailSetup,
	type EmailState,
	EmailRefused,
} from '../email/sender.js'
import type { HostingState } from '../hosting/index.js'
import type { CloudflareConnection } from './cloudflareHosting.js'

// The only code that knows Cloudflare's email (docs/hosting.md, "Email"): sending through the site's
// `send_email` binding, which needs no key, and the Email page's jobs with the site's key: turning a
// domain on for sending, whether it's ready, and the addresses it may send to.

const API = 'https://api.cloudflare.com/client/v4'
const TIMEOUT_MS = 10 * 1000
/** Where a domain's sending records are seen and put right, in the key's own account. */
const SENDING_SETTINGS = 'https://dash.cloudflare.com/?to=/:account/email-service/sending'
/** A confirmation link asked for again within a few minutes of the last: that one still works. */
const SENT_TOO_RECENTLY = 2025
/** The most addresses Cloudflare lists a page. */
const ADDRESSES_A_PAGE = 50

const NOT_IN_CONFIG = `Cloudflare's email isn't in the site's config: docs/hosting.md, "Email".`

// The binding's refusals an admin can put right (Cloudflare's codes, tried 2026-12-31); any other
// is a fault.
const refusals: Partial<Record<string, string>> = {
	E_SENDER_DOMAIN_NOT_CONFIGURED:
		"Cloudflare doesn't send from the From address's domain: save From again to turn it on.",
	E_EMAIL_SENDING_NOT_READY:
		"Cloudflare isn't ready to send from the From address's domain yet. Try again in a few minutes.",
	E_RECIPIENT_NOT_ALLOWED:
		'Cloudflare sends only to addresses that are confirmed: follow the link Cloudflare emailed to each. One just followed takes a minute to count.',
	E_RECIPIENT_PLAN_RESTRICTED:
		"Cloudflare's plan sends only to addresses that are confirmed: follow the link Cloudflare emailed to each.",
}
const coded = z.object({ code: z.string() })

/** Sends through the site's binding, or says it isn't in the site's config. */
export function cloudflareSender(binding: SendEmail | undefined): EmailSender {
	return {
		check: () =>
			binding ? Promise.resolve() : Promise.reject(new EmailRefused(NOT_IN_CONFIG)),
		async send({ from, to, subject, text }) {
			if (!binding) throw new EmailRefused(NOT_IN_CONFIG)
			try {
				await binding.send({
					from: { name: from.name, email: from.address },
					to,
					subject,
					text,
				})
			} catch (error) {
				const words = refusals[coded.safeParse(error).data?.code ?? '']
				if (words === undefined) throw error
				throw new EmailRefused(words, { cause: error })
			}
		},
	}
}

/** The site's connection to its host, as the hosting gives it. */
export interface SiteHosting {
	current: () => Promise<HostingState<unknown, CloudflareConnection>>
}

type NotReady = Extract<EmailState, { ready: false }>

// Cloudflare refused the key: said as the Logs page says it.
class KeyNotTaken extends Error {}

/** The Email page's jobs, with the site's key. `isInConfig`: the site's config has the binding. */
export function cloudflareSetup(isInConfig: boolean, hosting: SiteHosting): EmailSetup {
	// The key, or why there's none that works.
	async function keyOrWhy(): Promise<
		{ connection: CloudflareConnection; setInHost: boolean } | { why: NotReady }
	> {
		const current = await hosting.current()
		switch (current.state) {
			case 'host':
			case 'saved':
				return { connection: current.connection, setInHost: current.state === 'host' }
			case 'not-connected':
				return {
					why: notReady(
						`${USES_THE_KEY}, and the site isn't connected to its host. Connecting it is in the hosting guide.`,
					),
				}
			case 'none':
				return {
					why: notReady(`${USES_THE_KEY}, which hasn't been added yet.`, {
						to: 'hostingPage',
						words: 'Add the key on the Hosting page',
					}),
				}
			case 'host-missing':
				return {
					why: notReady(
						`${USES_THE_KEY}, set in the hosting's settings, and some of it is missing there.`,
						{ to: 'hostingPage', words: "See what's missing on the Hosting page" },
					),
				}
		}
	}

	// A job with the key. A refusal of the key is said in words, with where to replace it: where it
	// was set.
	async function withKey<T>(
		job: (connection: CloudflareConnection) => Promise<T>,
		refused: (why: NotReady) => T,
	): Promise<T> {
		const key = await keyOrWhy()
		if ('why' in key) return refused(key.why)
		try {
			return await job(key.connection)
		} catch (error) {
			if (!(error instanceof KeyNotTaken)) throw error
			return refused(
				key.setInHost
					? notReady(`${error.message} Replace it in the hosting's settings.`)
					: notReady(error.message, {
							to: 'hostingPage',
							words: 'Replace the key on the Hosting page',
						}),
			)
		}
	}
	const refuse = (why: NotReady): never => {
		throw new EmailRefused(why.link ? `${why.words} ${why.link.words}.` : why.words)
	}

	return {
		prepare: (fromAddress) =>
			withKey(async (connection) => {
				const domain = domainOf(fromAddress)
				const zone = await zoneOf(connection, domain)
				if (zone === null) throw new EmailRefused(notOnAccount(domain))
				// Turning it on adds its DNS records too.
				if (!(await sendingOf(connection, zone, domain)))
					await read(connection, `/zones/${zone}/email/sending/subdomains`, z.unknown(), {
						name: domain,
					})
			}, refuse),

		async state(fromAddress) {
			if (!isInConfig) return notReady(NOT_IN_CONFIG)
			return withKey(
				async (connection): Promise<EmailState> => {
					const domain = domainOf(fromAddress)
					const zone = await zoneOf(connection, domain)
					if (zone === null) return notReady(notOnAccount(domain))
					const sending = await sendingOf(connection, zone, domain)
					if (!sending)
						return notReady(
							`Not ready yet: ${domain} isn't turned on for sending. Save From again to turn it on.`,
						)
					const { result } = await read(
						connection,
						`/zones/${zone}/email/sending/subdomains/${sending.tag}/dns/status`,
						statusAnswer,
					)
					switch (result.status) {
						case 'ready':
							return { ready: true }
						// A record of the domain's is in the way, the one case an owner puts right there.
						case 'misconfigured':
						case 'unlocked':
							return notReady('Not ready yet: a DNS record is in the way', {
								to: 'host',
								words: "See Cloudflare's email sending settings",
								address: SENDING_SETTINGS,
							})
						// Its records are still going in.
						default:
							return notReady('Not ready yet')
					}
				},
				(why) => why,
			)
		},

		allow: (addresses) =>
			withKey(async (connection) => {
				const confirmed = await confirmedOf(connection)
				for (const address of addresses)
					if (!confirmed.get(address.toLowerCase())) await register(connection, address)
			}, refuse),

		// Without a key that works, nobody is known to be waiting: the state says why.
		waiting: (addresses) =>
			withKey(
				async (connection) => {
					const confirmed = await confirmedOf(connection)
					return addresses.filter((address) => !confirmed.get(address.toLowerCase()))
				},
				() => [],
			),
	}
}

const USES_THE_KEY = "Cloudflare's email is set up with the site's key to its host"

const notReady = (words: string, link: NotReady['link'] = null): NotReady => ({
	ready: false,
	words,
	link,
})
const notOnAccount = (domain: string) =>
	`The From address's domain, ${domain}, must be on the site's Cloudflare account to send from it.`
const domainOf = (address: string) => (address.split('@').at(-1) ?? '').toLowerCase()

const zonesAnswer = z.object({ result: z.array(z.object({ id: z.string() })) })
const sendingAnswer = z.object({ result: z.array(z.object({ name: z.string(), tag: z.string() })) })
const statusAnswer = z.object({ result: z.object({ status: z.string().optional() }) })
const addressesAnswer = z.object({
	result: z.array(z.object({ email: z.string(), verified: z.string().nullish() })),
	result_info: z
		.object({ page: z.number(), per_page: z.number(), total_count: z.number() })
		.optional(),
})
const refusedAnswer = z.object({ errors: z.array(z.object({ code: z.number() })) })

// The domain's zone in the key's account: the domain's own, or its nearest parent's; null for none.
async function zoneOf(connection: CloudflareConnection, domain: string): Promise<string | null> {
	const labels = domain.split('.')
	for (let at = 0; at <= labels.length - 2; at++) {
		const name = labels.slice(at).join('.')
		const asked = new URLSearchParams({ name, 'account.id': connection.accountId })
		const [zone] = (await read(connection, `/zones?${asked}`, zonesAnswer)).result
		if (zone) return zone.id
	}
	return null
}

const sendingOf = async (connection: CloudflareConnection, zone: string, domain: string) =>
	(await read(connection, `/zones/${zone}/email/sending/subdomains`, sendingAnswer)).result.find(
		({ name }) => name.toLowerCase() === domain,
	)

// The account's addresses, each with whether it's confirmed, read through every page.
async function confirmedOf(connection: CloudflareConnection): Promise<Map<string, boolean>> {
	const confirmed = new Map<string, boolean>()
	for (let page = 1; ; page++) {
		const asked = new URLSearchParams({
			page: String(page),
			per_page: String(ADDRESSES_A_PAGE),
		})
		const { result, result_info } = await read(
			connection,
			`${addressesPath(connection)}?${asked}`,
			addressesAnswer,
		)
		for (const { email, verified } of result)
			confirmed.set(email.toLowerCase(), Boolean(verified))
		if (
			!result.length
			|| !result_info
			|| page * result_info.per_page >= result_info.total_count
		)
			return confirmed
	}
}

// Cloudflare emails the address a link to confirm it, again if it's waiting.
async function register(connection: CloudflareConnection, address: string): Promise<void> {
	const response = await call(connection, addressesPath(connection), { email: address })
	if (response.ok) return
	const answer = await response.text()
	const refused = refusedAnswer.safeParse(parsedOrNull(answer)).data
	if (refused?.errors.some(({ code }) => code === SENT_TOO_RECENTLY)) return
	throw new Error(`Cloudflare's addresses answered ${response.status}: ${answer}`)
}

const addressesPath = ({ accountId }: CloudflareConnection) =>
	`/accounts/${encodeURIComponent(accountId)}/email/routing/addresses`

function parsedOrNull(text: string): unknown {
	try {
		return JSON.parse(text)
	} catch {
		return null
	}
}

async function read<T>(
	connection: CloudflareConnection,
	path: string,
	answer: z.ZodType<T>,
	body?: unknown,
): Promise<T> {
	const response = await call(connection, path, body)
	// Any other refusal is a fault of ours or Cloudflare's, logged as any failed call.
	if (!response.ok)
		throw new Error(`Cloudflare's email answered ${response.status}: ${await response.text()}`)
	return answer.parse(await response.json())
}

// A call with the site's key: a body is sent as a POST.
async function call(
	{ token }: CloudflareConnection,
	path: string,
	body?: unknown,
): Promise<Response> {
	const response = await fetch(`${API}${path}`, {
		...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
		headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
		signal: AbortSignal.timeout(TIMEOUT_MS),
	})
	// A key Cloudflare doesn't know is a 401; one not allowed, or for another account, a 403.
	if (response.status === 401)
		throw new KeyNotTaken("Cloudflare doesn't know the site's key: it may have been deleted.")
	if (response.status === 403)
		throw new KeyNotTaken(
			"Cloudflare refused the site's key: it isn't allowed to set up email, or is for another account.",
		)
	return response
}
