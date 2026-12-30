import type { ProblemReport } from '@sitefreq/shared/problemReports'
import { z } from 'zod'
import type { LogEntry, LogLevel } from './reader.js'

// The platform's reading of an entry, the same for every provider: whether a browser or the
// server logged it, and the page it's about.

/** Written into a browser's problem report as it's logged, so its entry says where it came from:
 * a provider keeps the fields logged, but not always the text (Cloudflare's takes a field called
 * `message` as the text). */
export const markedFromBrowser = { from: 'browser' } as const

// A browser report's details, by the report's own field names.
const fromBrowser = z.object({
	from: z.literal(markedFromBrowser.from),
	address: z.string(),
} satisfies Record<keyof typeof markedFromBrowser | keyof Pick<ProblemReport, 'address'>, unknown>)

/** An entry as the Logs page shows it. */
export interface LogRow {
	time: number
	level: LogLevel
	from: 'server' | 'browser'
	message: string
	/** The page it's about: a browser's, or the server's request. */
	address: string | null
}

export function logRow({ time, level, message, details, requestAddress }: LogEntry): LogRow {
	const browser = fromBrowser.safeParse(details)
	return browser.success
		? { time, level, from: 'browser', message, address: browser.data.address }
		: { time, level, from: 'server', message, address: requestAddress }
}
