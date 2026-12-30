// A problem met in this browser, sent to the site's server for its logs (T-301; docs/errors.md,
// "Reports of browser problems"). Only what's known to be a bug is sent: services/errors.ts sorts a
// caught error first. Knows nothing of the app, so the drawing realm's problems are sent from here too.
import {
	MAX_PROBLEM_REPORT_BYTES,
	PROBLEM_REPORTS_PATH,
	type ProblemReport,
} from '@sitefreq/shared/problemReports'
import { STAMP_META } from '@sitefreq/shared/stamp'

/** What a report says of an error, which the drawing realm sends to the page in place of the error
 * itself (only text crosses). */
export interface ProblemSeen {
	message: string
	stack: string
}

/** An error's message, with what caused it (TipTap's "Invalid JSON content" says which block in its
 * cause), and its stack. Chrome's stack starts with what the error says, again; Firefox's and
 * Safari's start with where it happened. */
export function problemSeen(error: unknown): ProblemSeen {
	if (!(error instanceof Error)) return { message: String(error), stack: '' }
	const said = error.message ? `${error.name}: ${error.message}` : error.name
	const stack = error.stack ?? ''
	return {
		message: messageWithCauses(error),
		stack: stack.startsWith(`${said}\n`) ? stack.slice(said.length + 1) : stack,
	}
}

// Each cause's message after the one it caused, as the app words a refusal with its cause.
const messageWithCauses = (error: Error, seen = new Set<unknown>([error])): string => {
	const { cause } = error
	if (cause === undefined || seen.has(cause)) return error.message
	seen.add(cause)
	const caused = cause instanceof Error ? messageWithCauses(cause, seen) : String(cause)
	return `${error.message}: ${caused}`
}

// At most this many a page load, each problem once: an error in a loop, or many at once, sends
// little.
const MOST_A_PAGE_LOAD = 10
const sent = new Set<string>()

/** Sends a report of a problem, unless this one was sent since the page loaded. Never fails: a report
 * that can't be sent is dropped, as reporting it would be one more. */
export function sendReport(problem: string, { message, stack }: ProblemSeen): void {
	const once = [problem, message, stack.split('\n', 1)[0]].join('\n')
	if (sent.has(once) || sent.size >= MOST_A_PAGE_LOAD) return
	sent.add(once)
	const buildStamp =
		document.querySelector<HTMLMetaElement>(`meta[name="${STAMP_META}"]`)?.content ?? ''
	const report = { problem, message, stack, address: location.href, buildStamp }
	// keepalive: sent even as the page is left.
	fetch(PROBLEM_REPORTS_PATH, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: fitted(report),
		keepalive: true,
	}).catch(() => undefined)
}

const bytes = (text: string) => new TextEncoder().encode(text).length

/** The report as JSON, its longest field cut until it fits: cutting as many characters as it's over
 * takes at least that many bytes off. */
export function fitted(report: ProblemReport): string {
	let body = JSON.stringify(report)
	for (let over = bytes(body) - MAX_PROBLEM_REPORT_BYTES; over > 0;) {
		const fields = Object.keys(report) as (keyof ProblemReport)[]
		const longest = fields.reduce((a, b) => (report[b].length > report[a].length ? b : a))
		report = { ...report, [longest]: report[longest].slice(0, -over) }
		body = JSON.stringify(report)
		over = bytes(body) - MAX_PROBLEM_REPORT_BYTES
	}
	return body
}
