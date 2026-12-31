// The platform's server, which a site's server entry makes with its own settings:
// `export default createSiteServer({ … })`. One Worker answers every address no static file
// matched (Workers' static assets serve the files first): the platform's own, then the app's page
// for any other, so a platform update adding an address needs no change to a site.
import { SERVER_WORDS } from '@sitefreq/shared/appRoutes'
import { STYLESHEET_PATH } from '@sitefreq/shared/stylesheet'
import type { AnyRouter } from '@trpc/server'
import { drizzle } from 'drizzle-orm/d1'
import type { WaitUntil } from '../auth/sessions.js'
import { mergeRouters } from '../config/trpc.js'
import { takeDeploymentEvents } from '../deployments/index.js'
import { appRouter } from '../routes/appRouter.js'
import { appPage } from './appPage.js'
import { calls } from './calls.js'
import { crawlerFile } from './crawlerFiles.js'
import { maintainerDocs } from './maintainerDocs.js'
import type { PolicySources } from './pageDocument/policy.js'
import { problemReports } from './problemReports.js'
import { publishedPage } from './publishedPage.js'
import { signIn } from './signIn.js'
import { stylesheet } from './stylesheet.js'
import { upload } from './upload.js'

/** What the server is given: the bindings in the site's wrangler.toml, and its settings. */
export interface ServerEnv {
	DB: D1Database
	ASSETS: Fetcher
	/** Where uploaded pictures are kept; without it, none can be added. */
	PICTURES?: KVNamespace
	/** Where pages drawn ahead of time are kept; without it, none are. */
	DRAWINGS?: KVNamespace
	/** What counts browsers' problem reports, so one address can't fill the logs; without it, none
	 * are taken. */
	PROBLEM_REPORTS?: RateLimit
	readonly [setting: string]: unknown
}

export interface SiteServerSettings {
	/**
	 * The site's own calls, made with the platform's `router` and procedures, joined to the
	 * platform's at /trpc. A name the platform's calls already use stops the server starting.
	 */
	calls?: AnyRouter
	/**
	 * Sources the site's own scripts need beyond the platform's security policy (a map's), by
	 * directive: for every page, or only for pages loaded signed in. A policy is fixed when its page
	 * loads, and signing in always loads a page.
	 */
	policySources?: { forEveryone?: PolicySources; forSignedIn?: PolicySources }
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
				case SERVER_WORDS.calls:
					return calls(request, env, waitUntil, joinedCalls)
				case SERVER_WORDS.signIn:
					if (rest.length === 1) return signIn(request, env, waitUntil, rest[0] ?? '')
					break
				case SERVER_WORDS.stylesheet:
					if (pathname === STYLESHEET_PATH) return stylesheet(request, env.DB, waitUntil)
					break
				case SERVER_WORDS.uploads:
					if (rest.length === 1) return upload(request, env, waitUntil, rest[0] ?? '')
					break
				case SERVER_WORDS.publishedPage:
					if (rest.length > 0) return publishedPage(request, env, rest)
					break
				case SERVER_WORDS.problemReports:
					if (rest.length === 0) return problemReports(request, env, waitUntil)
					break
				case SERVER_WORDS.maintainerDocs:
					return maintainerDocs(request, env, waitUntil, rest.join('/'))
				case 'sitemap.xml':
				case 'robots.txt':
					// A site's own file of that name is served before the server is asked.
					if (rest.length === 0) return crawlerFile(first, request, env)
					break
			}
			// Any other address: the app's page, which shows the page at that address or says there's
			// none.
			return appPage(request, env, settings, waitUntil)
		},
		// The host's messages about the site's deployments, from the queue the Worker consumes
		// (docs/hosting.md, "Failed deployments"). Returning takes the batch off the queue.
		async queue(batch, env) {
			await takeDeploymentEvents(drizzle(env.DB), env, batch.messages)
		},
	}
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
// For a refusal none of those says (a site's setting missing): the error of the builders
// above, so a site needs no tRPC of its own.
export { TRPCError } from '@trpc/server'
export { definedFields, mustExist, nameRule } from '../lib/index.js'
export type { PolicyDirective, PolicySources } from './pageDocument/policy.js'
