// The platform's server, which a site's server entry makes with its own settings:
// `export default createSiteServer({ … })`. One Worker answers every address no static file
// matched (Workers' static assets serve the files first): the platform's own, then the app's page
// for any other, so a platform update adding an address needs no change to a site.
import { STYLESHEET_PATH } from '@sitefreq/shared/stylesheet'
import type { AnyRouter } from '@trpc/server'
import type { WaitUntil } from '../auth/sessions.js'
import { mergeRouters } from '../config/trpc.js'
import { appRouter } from '../routes/appRouter.js'
import { calls } from './calls.js'
import { maintainerDocs } from './maintainerDocs.js'
import { signIn } from './signIn.js'
import { stylesheet } from './stylesheet.js'

/** What the server is given: the bindings in the site's wrangler.toml, and its settings. */
export interface ServerEnv {
	DB: D1Database
	ASSETS: Fetcher
	readonly [setting: string]: unknown
}

export interface SiteServerSettings {
	/**
	 * The site's own calls, made with the platform's `router` and procedures, joined to the
	 * platform's at /trpc. A name the platform's calls already use stops the server starting.
	 */
	calls?: AnyRouter
}

export function createSiteServer(settings: SiteServerSettings = {}): ExportedHandler<ServerEnv> {
	// tRPC refuses a name both lists use ("Duplicate key"), here, as the server starts.
	const joinedCalls = settings.calls ? mergeRouters(appRouter, settings.calls) : appRouter
	return {
		async fetch(request, env, context) {
			const { pathname } = new URL(request.url)
			const waitUntil: WaitUntil = (promise) => context.waitUntil(promise)
			const [, first, ...rest] = pathname.split('/')
			switch (first) {
				case 'trpc':
					return calls(request, env, waitUntil, joinedCalls)
				case 'auth':
					if (rest.length === 1) return signIn(request, env, waitUntil, rest[0] ?? '')
					break
				case 'styles':
					if (pathname === STYLESHEET_PATH) return stylesheet(request, env.DB, waitUntil)
					break
				case 'maintainer-docs':
					return maintainerDocs(request, env, waitUntil, rest.join('/'))
			}
			return appPage(request, env)
		},
	}
}

// Any other address: the app's page, which shows the page at that address or says there's none.
function appPage(request: Request, env: ServerEnv): Promise<Response> | Response {
	if (request.method !== 'GET' && request.method !== 'HEAD')
		return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
	return env.ASSETS.fetch(new Request(new URL('/', request.url), request))
}

// What a site's own calls are made with, and the helpers their queries share with the platform's
// (docs/database.md, "How we use it").
export {
	accountProcedure,
	adminProcedure,
	publicProcedure,
	router,
	secureProcedure,
	type Context,
} from '../config/trpc.js'
export { newestId, writeTogether, type Db } from '../db.js'
export { ConflictError, NotFoundError, ValidationError } from '../domain/errors.js'
// For a refusal none of those says (Somefreq's map without its key): the error of the builders
// above, so a site needs no tRPC of its own.
export { TRPCError } from '@trpc/server'
export { definedFields, mustExist, nameRule } from '../lib/index.js'
