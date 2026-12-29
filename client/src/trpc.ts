import { sendForm } from '#/pictures/sendForm'
import { readPublishedPage as readPage } from '#/services/publishedPageRead'
import { signedOut } from '#/services/session'
import {
	createTRPCClient,
	httpBatchLink,
	httpLink,
	splitLink,
	type TRPCClient,
	type TRPCLink,
} from '@trpc/client'
import type { AnyRouter } from '@trpc/server'
import { tap } from '@trpc/server/observable'

import type { AppRouter, JoinedCalls } from '@sitefreq/api/appRouter'
import type { PublicPageReadOutputs } from '@sitefreq/api/publicPageReads'
import superjson from 'superjson'

// An answer that you're not signed in means your session has ended (docs/auth.md, "Client").
const signedOutLink: TRPCLink<AppRouter> =
	() =>
	({ next, op }) =>
		next(op).pipe(
			tap({
				error: (error) => {
					if (error.data?.code === 'UNAUTHORIZED') signedOut()
				},
			}),
		)

// A call the server hasn't answered within this time fails as a call with no answer does: worded
// the same (services/errors.ts), and not asked again (config/queryClient.ts). A page takes a
// second or two to send from a slow phone connection.
const answerWithin = 30_000

// The browser's way to make the platform's calls, and a site's: the same signing out and time limit.
const callsClient = (): TRPCClient<AppRouter> =>
	createTRPCClient<AppRouter>({
		links: [
			signedOutLink,
			splitLink({
				condition: ({ input }) => input instanceof FormData,
				// A form goes by itself, as it can't be joined to other calls.
				true: httpLink({
					transformer: superjson,
					url: '/trpc',
					fetch: (url, options) => {
						if (!(options?.body instanceof FormData))
							throw new Error('Only a form is sent this way')
						return sendForm(String(url), options.body, options.signal)
					},
				}),
				false: httpBatchLink({
					transformer: superjson,
					// The page's own origin, with its sign-in cookie; in dev, Vite passes it on to wrangler
					// (build/sitefreq.ts).
					url: '/trpc',
					// One signal for the time limit and tRPC's own cancel, joined by hand: WebKit can discard a
					// signal from AbortSignal.any that only the fetch holds, and the fetch then never ends. The
					// limit isn't cleared when the reply starts, so it covers reading the reply too.
					fetch: (url, options) => {
						const stop = new AbortController()
						setTimeout(() => stop.abort(), answerWithin)
						const cancel = options?.signal
						if (cancel?.aborted) stop.abort()
						else cancel?.addEventListener('abort', () => stop.abort(), { once: true })
						return fetch(url, { ...options, signal: stop.signal })
					},
				}),
			}),
		],
	})

/**
 * The platform's calls, from the browser: `trpc.session.get.query()`. A site making its own calls
 * too uses `createSiteTrpcClient`.
 */
const trpc: TRPCClient<AppRouter> = callsClient()

/**
 * A site's way to make its own calls, and the platform's, from the browser: the site's server
 * joins them (`createSiteServer`'s `calls`), and this names them the same way, from their type:
 * `createSiteTrpcClient<typeof testSiteCalls>()`.
 */
function createSiteTrpcClient<SiteCalls extends AnyRouter>(): TRPCClient<JoinedCalls<SiteCalls>>
// A client's type only names the calls the server has: the links and what goes over the wire
// are the platform's whichever calls are joined. tRPC types its links by conditional types that
// TypeScript can't settle for a list still to be named, so the body makes the platform's client
// and this overload names the joined list (the same trust as any tRPC client in its server's type).
function createSiteTrpcClient(): TRPCClient<AppRouter> {
	return callsClient()
}

/** A published page with its content, or null: not a call, but within a call's time limit
 * (publishedPageRead.ts). */
const readPublishedPage = (slug: string): Promise<PublicPageReadOutputs['page']> =>
	readPage(slug, answerWithin)

export { createSiteTrpcClient, readPublishedPage, trpc }
