import type { ProblemReport } from '@sitefreq/shared/problemReports'
import { z } from 'zod'
import type { FailedDeployment } from '../deployments/failedDeployment.js'
import type { LogEntry, LogLevel } from './reader.js'

// The platform's reading of an entry, the same for every provider: whether a browser, a deployment
// or the server logged it, and the address it's about.

/** Written into a browser's problem report as it's logged, so its entry says where it came from:
 * a provider keeps the fields logged, but not always the text (Cloudflare's takes a field called
 * `message` as the text). */
export const markedFromBrowser = { from: 'browser' } as const

/** Written into a failed deployment as it's logged, as a browser's report is marked. */
export const markedFromDeployment = { from: 'deployment' } as const

// A browser report's details, by the report's own field names.
const fromBrowser = z.object({
	from: z.literal(markedFromBrowser.from),
	address: z.string(),
} satisfies Record<keyof typeof markedFromBrowser | keyof Pick<ProblemReport, 'address'>, unknown>)

// A failed deployment's details, by its own field names.
const fromDeployment = z.object({
	from: z.literal(markedFromDeployment.from),
	logAddress: z.string(),
} satisfies Record<
	keyof typeof markedFromDeployment | keyof Pick<FailedDeployment, 'logAddress'>,
	unknown
>)

/** An entry as the Logs page shows it. */
export interface LogRow {
	time: number
	level: LogLevel
	from: 'server' | 'browser' | 'deployment'
	message: string
	/** The address it's about: a browser's page, the server's request, or a deployment's log. */
	address: string | null
}

export function logRow({ time, level, message, details, requestAddress }: LogEntry): LogRow {
	const browser = fromBrowser.safeParse(details)
	if (browser.success)
		return { time, level, from: 'browser', message, address: browser.data.address }
	const deployment = fromDeployment.safeParse(details)
	if (deployment.success)
		return { time, level, from: 'deployment', message, address: deployment.data.logAddress }
	return { time, level, from: 'server', message, address: requestAddress }
}
