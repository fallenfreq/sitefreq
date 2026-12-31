// /problem-reports: a problem a browser met, written to the site's logs beside the server's own
// (docs/errors.md, "Reports of browser problems"). Anyone's browser sends them, signed in or not,
// so each is checked and counted before it's read (docs/hosting.md, "Problem reports").
import { MAX_PROBLEM_REPORT_BYTES, type ProblemReport } from '@sitefreq/shared/problemReports'
import { z } from 'zod'
import { fromOurPages } from '../auth/http.js'
import { authFromEnv, type RequestSession } from '../auth/index.js'
import type { WaitUntil } from '../auth/sessions.js'
import { errorForLogs } from '../errorForLogs.js'
import { markedFromBrowser } from '../logs/index.js'
import { PLATFORM_VERSION } from '../version.js'
import type { ServerEnv } from './index.js'

const problemReport = z.strictObject({
	problem: z.string(),
	message: z.string(),
	stack: z.string(),
	address: z.string(),
	buildStamp: z.string(),
}) satisfies z.ZodType<ProblemReport>

export async function problemReports(
	request: Request,
	env: ServerEnv,
	waitUntil: WaitUntil,
): Promise<Response> {
	try {
		const auth = authFromEnv(env)
		// Cloudflare's, here only: its rate limiter, and the visitor's address as it gives it, which it
		// sets on every request (as wrangler's dev server does).
		const limiter = env.PROBLEM_REPORTS
		return await takeReport(request, {
			allowsOneMore:
				limiter && (async (visitor) => (await limiter.limit({ key: visitor })).success),
			visitor: request.headers.get('CF-Connecting-IP'),
			origins: auth.appOrigins,
			session: auth.forRequest(request, waitUntil),
		})
	} catch (error) {
		console.error('Taking a problem report failed:', errorForLogs(error))
		return new Response('Internal Server Error', { status: 500 })
	}
}

/** Logs a report, or refuses it, logging nothing: what's refused is never a browser of ours meeting
 * a problem, and logging it would let anyone fill the logs. */
export async function takeReport(
	request: Request,
	{
		allowsOneMore,
		visitor,
		origins,
		session,
	}: {
		/** Whether this visitor may send one more now; none where the site counts nothing. */
		allowsOneMore: ((visitor: string) => Promise<boolean>) | undefined
		/** The visitor's address, as the host gives it. */
		visitor: string | null
		origins: readonly string[]
		session: Pick<RequestSession, 'user'>
	},
): Promise<Response> {
	// A site that hasn't the setting takes none, so it can't be flooded through here.
	if (!allowsOneMore) return new Response('Not Found', { status: 404 })
	if (request.method !== 'POST')
		return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } })
	if (!fromOurPages(request.headers, origins)) return new Response('Forbidden', { status: 403 })
	const type = request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase()
	if (type !== 'application/json') return new Response('Unsupported Media Type', { status: 415 })
	// A body is never longer than it says, and fetch says it for the text the browser sends.
	const length = Number(request.headers.get('Content-Length') ?? NaN)
	if (!(length <= MAX_PROBLEM_REPORT_BYTES))
		return new Response('Content Too Large', { status: 413 })
	// The host gives it for every request: without it, the request didn't come through the host.
	if (!visitor) return new Response('Bad Request', { status: 400 })
	if (!(await allowsOneMore(visitor))) return new Response('Too Many Requests', { status: 429 })
	const report = problemReport.safeParse(await request.json().catch(() => undefined))
	if (!report.success) return new Response('Bad Request', { status: 400 })
	const user = await session.user()
	console.error('A browser met a problem:', {
		...report.data,
		browser: request.headers.get('User-Agent'),
		sitefreqVersion: PLATFORM_VERSION,
		account: user?.subject ?? null,
		// Last, so nothing before it can replace it.
		...markedFromBrowser,
	})
	return new Response(null, { status: 204 })
}
