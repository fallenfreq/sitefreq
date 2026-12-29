// The calls of the drawing realm (realm.ts), in place of the browser's (trpc.ts): the platform's Vite
// plugin builds the realm with this file wherever the app imports that one (build/sitefreq.ts), so it
// exports the same. Its reads send no cookie, so they see only what a signed-out visitor sees. While
// a page is drawn it refuses every call and notes it: a drawing reads only what its route's reads
// fetched first (T-279).
import { readPublishedPage as readPage } from '#/services/publishedPageRead'
import type { AppRouter, JoinedCalls } from '@sitefreq/api/appRouter'
import type { PublicPageReadOutputs } from '@sitefreq/api/publicPageReads'
import { SERVER_WORDS } from '@sitefreq/shared/appRoutes'
import {
	createTRPCClient,
	httpBatchLink,
	TRPCClientError,
	type TRPCClient,
	type TRPCLink,
} from '@trpc/client'
import type { AnyRouter } from '@trpc/server'
import { observable } from '@trpc/server/observable'
import superjson from 'superjson'

const ANSWER_WITHIN = 30_000

// The calls refused since the drawing started; none while no drawing is.
let refused: string[] | null = null

const refusingLink: TRPCLink<AppRouter> =
	() =>
	({ next, op }) => {
		if (refused === null) return next(op)
		refused.push(op.path)
		return observable(({ error }) =>
			error(new TRPCClientError(`A drawing makes no calls: ${op.path} was asked for`)),
		)
	}

const callsClient = (): TRPCClient<AppRouter> =>
	createTRPCClient<AppRouter>({
		links: [
			refusingLink,
			httpBatchLink({
				transformer: superjson,
				// The realm's own origin, which is the site's.
				url: '/trpc',
				// Within the browser's time limit (trpc.ts), so a read that never ends fails the drawing.
				fetch: (url, options) => {
					const stop = new AbortController()
					setTimeout(() => stop.abort(), ANSWER_WITHIN)
					const cancel = options?.signal
					if (cancel?.aborted) stop.abort()
					else cancel?.addEventListener('abort', () => stop.abort(), { once: true })
					return fetch(url, { ...options, signal: stop.signal, credentials: 'omit' })
				},
			}),
		],
	})

/** The platform's calls, as a signed-out visitor makes them. */
const trpc: TRPCClient<AppRouter> = callsClient()

/** A site's calls and the platform's, as a signed-out visitor makes them (trpc.ts). */
function createSiteTrpcClient<SiteCalls extends AnyRouter>(): TRPCClient<JoinedCalls<SiteCalls>>
// As trpc.ts's: the links are the same whichever calls are joined.
function createSiteTrpcClient(): TRPCClient<AppRouter> {
	return callsClient()
}

/** A published page with its content, or null, as trpc.ts's: refused while a page is drawn, as a
 * call is. */
function readPublishedPage(slug: string): Promise<PublicPageReadOutputs['page']> {
	if (refused === null) return readPage(slug, ANSWER_WITHIN)
	refused.push(SERVER_WORDS.publishedPage)
	return Promise.reject(
		new Error(`A drawing makes no calls: ${SERVER_WORDS.publishedPage} was asked for`),
	)
}

/** Refuses every call until the returned function is called, which says which were asked for. */
function refuseCalls(): () => string[] {
	const asked: string[] = []
	refused = asked
	return () => {
		refused = null
		return asked
	}
}

export { createSiteTrpcClient, readPublishedPage, refuseCalls, trpc }
