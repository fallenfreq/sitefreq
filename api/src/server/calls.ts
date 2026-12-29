import { MAX_PICTURE_BYTES } from '@sitefreq/shared/uploads'
import type { AnyRouter } from '@trpc/server'
import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { drizzle } from 'drizzle-orm/d1'
import { fromOurPages } from '../auth/http.js'
import { authFromEnv } from '../auth/index.js'
import type { WaitUntil } from '../auth/sessions.js'
import { platformEnv } from '../config/envs.js'
import type { Context } from '../config/trpc.js'
import { databaseError } from '../db.js'
import { readAppAddresses } from './appAddresses.js'
import { bodyContentFault } from './bodyContent.js'
import type { ServerEnv } from './index.js'
import { serverStamp } from './stamp.js'
import { dropCachedStylesheet } from './stylesheet.js'

// /trpc: the calls, the platform's and the site's joined (index.ts).
export async function calls(
	request: Request,
	env: ServerEnv,
	waitUntil: WaitUntil,
	router: AnyRouter,
): Promise<Response> {
	try {
		const { DB } = platformEnv(env)
		const auth = authFromEnv(env)
		const refused = refusal(request, auth.appOrigins)
		if (refused) return refused

		const session = auth.forRequest(request, waitUntil)
		return await fetchRequestHandler({
			endpoint: '/trpc',
			req: request,
			router,
			createContext: (): Context => {
				return {
					db: drizzle(DB),
					session,
					env,
					buildStamp: () => serverStamp(env.ASSETS),
					appAddresses: () => readAppAddresses(env.ASSETS),
					dropCachedStylesheet: () => dropCachedStylesheet(request.url),
					bodyContentFault,
					waitUntil,
				}
			},
			// An answer that depends on who's signed in is never kept by a cache.
			responseMeta: () =>
				session.used ? { headers: new Headers({ 'Cache-Control': 'no-store' }) } : {},
			// Logs every error the user can't act on, in full, but a failed query as the database
			// put it (db.ts); what the answer says is decided in config/trpc.ts.
			onError: ({ error, path }) => {
				if (error.code === 'INTERNAL_SERVER_ERROR')
					console.error(
						`tRPC ${path ?? 'request'} failed:`,
						databaseError(error.cause ?? error),
					)
			},
		})
	} catch (error) {
		// Failures before or around tRPC: settings, sign-in setup, our own hooks.
		console.error('tRPC handler failed:', error)
		return new Response('Internal Server Error', { status: 500 })
	}
}

// The most a picture's form holds beside its file: its name, sizes and description.
const FORM_FIELDS_BYTES = 20_000

// Anything but a query must come from our own pages: another site can send a form without asking.
// Queries are GETs and change nothing (docs/auth.md, "Forged requests").
export function refusal(request: Request, origins: readonly string[]): Response | null {
	if (request.method === 'GET' || request.method === 'HEAD') return null
	if (!fromOurPages(request.headers, origins)) {
		console.warn('Refused a cross-site request:', {
			site: request.headers.get('Sec-Fetch-Site'),
			origin: request.headers.get('Origin'),
		})
		return new Response('Forbidden', { status: 403 })
	}
	const type = request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase()
	if (type === 'application/json') return null
	// A form carries a picture (adminPictures.add): refused by its stated size, before it's read.
	if (type !== 'multipart/form-data')
		return new Response('Unsupported Media Type', { status: 415 })
	const length = Number(request.headers.get('Content-Length') ?? NaN)
	if (!(length <= MAX_PICTURE_BYTES + FORM_FIELDS_BYTES))
		return new Response('Content Too Large', { status: 413 })
	return null
}
