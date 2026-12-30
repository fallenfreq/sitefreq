import { z } from 'zod'
import { type LogEntry, type LogLevel, type LogReader, LogsRefused } from '../logs/reader.js'

// The only code that knows Cloudflare's logs (docs/hosting.md, "Logs"): its settings, its query,
// and its fields. Workers Logs, read through Cloudflare's telemetry query API with a read-only key.

const settingsSchema = z.object({
	CLOUDFLARE_READ_TOKEN: z.string().min(1),
	CLOUDFLARE_ACCOUNT_ID: z.string().min(1),
	CLOUDFLARE_WORKER_NAME: z.string().min(1),
	// Staging's alone: its entries are marked with its preview's name; live's with none.
	CLOUDFLARE_PREVIEW_NAME: z.string().min(1).optional(),
})

const TIMEOUT_MS = 10 * 1000
// How far back the free plan keeps them; asking further finds nothing.
const KEPT_MS = 7 * 24 * 60 * 60 * 1000

// What we read of an event. Every event the trial call met had these (2026-12-30).
const eventSchema = z.object({
	timestamp: z.number(),
	// The text and the fields logged with it.
	source: z.record(z.string(), z.unknown()),
	$metadata: z.object({
		id: z.string(),
		message: z.string(),
		level: z.string().optional(),
	}),
	$workers: z
		.object({
			event: z.object({ request: z.object({ url: z.string() }).optional() }).optional(),
		})
		.optional(),
})
const answerSchema = z.object({
	result: z.object({ events: z.object({ events: z.array(eventSchema) }) }),
})

const levels: Partial<Record<string, LogLevel>> = { error: 'error', warn: 'warning' }

const filter = (key: string, operation: string, value?: string) => ({
	key,
	operation,
	type: 'string',
	...(value === undefined ? {} : { value }),
})

/** The site's Cloudflare logs, or null when its settings aren't all there (not connected). */
export function cloudflareLogs(env: unknown): LogReader | null {
	const settings = settingsSchema.safeParse(env)
	if (!settings.success) return null
	const {
		CLOUDFLARE_READ_TOKEN: token,
		CLOUDFLARE_ACCOUNT_ID: account,
		CLOUDFLARE_WORKER_NAME: worker,
		CLOUDFLARE_PREVIEW_NAME: preview,
	} = settings.data
	const address = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/workers/observability/telemetry/query`

	return {
		async read({ problemsOnly, count, older }) {
			const to = Date.now()
			const filters = [
				filter('$workers.scriptName', 'eq', worker),
				preview
					? filter('$workers.preview.slug', 'eq', preview)
					: filter('$workers.preview.slug', 'is_null'),
				...(problemsOnly ? [filter('$metadata.level', 'in', 'error,warn')] : []),
			]
			const response = await fetch(address, {
				method: 'POST',
				headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
				body: JSON.stringify({
					queryId: 'sitefreq-logs',
					view: 'events',
					// One more than shown says whether there are older.
					limit: count + 1,
					timeframe: { from: to - KEPT_MS, to },
					parameters: { filterCombination: 'and', filters },
					// Its offset goes by an event's id, so a later window still continues there.
					...(older ? { offset: older, offsetDirection: 'next' } : {}),
				}),
				signal: AbortSignal.timeout(TIMEOUT_MS),
			})
			// A key Cloudflare doesn't know is a 401; one not allowed, or for another account, a 403.
			if (response.status === 401 || response.status === 403)
				throw new LogsRefused(
					"Cloudflare refused the site's logs key: it may have been deleted or not be allowed to read logs, or the account ID may be wrong",
				)
			// Any other refusal is a fault of ours or Cloudflare's, logged as any failed call.
			if (!response.ok)
				throw new Error(
					`Cloudflare's logs answered ${response.status}: ${await response.text()}`,
				)
			const events = answerSchema.parse(await response.json()).result.events.events
			const shown = events.slice(0, count)
			return {
				entries: shown.map(entryOf),
				older: events.length > count ? (shown.at(-1)?.$metadata.id ?? null) : null,
			}
		},
	}
}

function entryOf({
	timestamp,
	source,
	$metadata,
	$workers,
}: z.infer<typeof eventSchema>): LogEntry {
	// The fields logged with the text, without the two Cloudflare copies into them.
	const { message: _message, level: _level, ...details } = source
	return {
		time: timestamp,
		level: levels[$metadata.level ?? ''] ?? 'info',
		message: $metadata.message,
		details,
		requestAddress: $workers?.event?.request?.url ?? null,
	}
}
