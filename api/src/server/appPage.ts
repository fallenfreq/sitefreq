// The app's page, for every address the server doesn't answer itself (T-279): the site's page with
// this answer's nonce, title and security policy. A signed-out request for a public page (home, a
// page, a collection) also gets its head and status from its route's reads, and its drawing made
// ahead of time, with the data it was drawn from, while the drawing is current. Signed in, the app
// as it always was.
import { slugCase } from '@sitefreq/shared/slug'
import { dehydrate, QueryClient } from '@tanstack/query-core'
import { TRPCError } from '@trpc/server'
import { drizzle } from 'drizzle-orm/d1'
import superjson from 'superjson'
import { createMemoryHistory, createRouter } from 'vue-router'
import { authFromEnv, type RequestSession } from '../auth/index.js'
import type { Context } from '../config/trpc.js'
import { collectionFingerprint } from '../domain/collectionFingerprint.js'
import { collectionServing, pageServing } from '../domain/drawings.js'
import type { PublishedThemes } from '../domain/publishedThemes.js'
import { createPublicPageCaller } from '../routes/publicPageCalls.js'
import { publicPageHead, type PublicPageHeadReads } from '../routes/publicPageHead.js'
import {
	HOME_SLUG,
	type PublicPageData,
	publicPagePaths,
	publicPageReads,
} from '../routes/publicPageReads.js'
import { bodyContentFault } from './bodyContent.js'
import type { ServerEnv, SiteServerSettings } from './index.js'
import { type DrawnPage, newNonce, pageDocument } from './pageDocument/document.js'
import { securityPolicy } from './pageDocument/policy.js'
import { readShell } from './pageDocument/shell.js'
import { serverStamp } from './stamp.js'
import { dropCachedStylesheet } from './stylesheet.js'

// The public pages' addresses, read by Vue Router as the app's router reads them (publicPagePaths),
// their parameters decoded.
const publicPages = createRouter({
	history: createMemoryHistory(),
	routes: Object.entries(publicPagePaths).map(([name, path]) => ({ name, path, component: {} })),
})

// Read as a signed-out visitor reads them.
const signedOut: RequestSession = {
	used: false,
	user: () => Promise.resolve(null),
	checkedUser: () => Promise.resolve(null),
	account: () => Promise.resolve(null),
}

/** What a public page's answer is made of, from its route's reads. */
interface PublicPageAnswer {
	status: 200 | 404
	head: PublicPageHeadReads
	/** Its drawing and the data it was drawn from, while it's current. */
	drawn?: DrawnPage
}

const paramOf = (param: string | readonly string[] | undefined) =>
	typeof param === 'string' ? param : ''

/** The app's page for this request. */
export async function appPage(
	request: Request,
	env: ServerEnv,
	settings: SiteServerSettings,
): Promise<Response> {
	if (request.method !== 'GET' && request.method !== 'HEAD')
		return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
	const auth = authFromEnv(env)
	const signedIn = auth.cookies.session.read(request.headers.get('Cookie')) !== null
	const { policySources = {} } = settings
	const nonce = newNonce()
	const [shell, answer] = await Promise.all([
		readShell(env.ASSETS),
		signedIn ? null : publicPageAnswer(new URL(request.url), env).catch(answerOnFailedReads),
	])
	const origin = auth.appOrigins[0] ?? new URL(request.url).origin
	return pageDocument(shell, {
		nonce,
		policy: securityPolicy(
			nonce,
			signOutSources(env),
			policySources.forEveryone ?? {},
			signedIn ? (policySources.forSignedIn ?? {}) : {},
		),
		head: publicPageHead(answer?.head ?? { route: 'other' }, { title: settings.title, origin }),
		siteOrigin: origin,
		status: answer?.status ?? 200,
		...(answer?.drawn ? { drawn: answer.drawn } : {}),
		headersOnly: request.method === 'HEAD',
	})
}

// An address whose slug the reads refuse (not a slug, too long for one, or not decodable) names
// nothing. A public page whose reads failed otherwise is answered as any other address: the app
// reads again, and says so if it fails too.
function answerOnFailedReads(error: unknown): PublicPageAnswer | null {
	if (error instanceof TRPCError && error.code === 'BAD_REQUEST')
		return { status: 404, head: { route: 'other' } }
	console.error("A public page's reads failed:", error)
	return null
}

// Signing out is a form, which the server sends on to the provider's own sign-out page: a form's
// destination includes where it's redirected.
// None on a site with no provider set (the test site).
function signOutSources(env: ServerEnv) {
	const issuer = env['OIDC_ISSUER']
	if (typeof issuer !== 'string') return {}
	try {
		return { 'form-action': [new URL(issuer).origin] }
	} catch {
		return {}
	}
}

// A public page's status, head and drawing, from its route's reads; none for any other address.
async function publicPageAnswer(url: URL, env: ServerEnv): Promise<PublicPageAnswer | null> {
	const route = publicPages.resolve(url.pathname)
	const db = drizzle(env.DB)
	const buildStamp = () => serverStamp(env.ASSETS)
	const context: Context = {
		db,
		session: signedOut,
		env,
		buildStamp,
		dropCachedStylesheet: () => dropCachedStylesheet(url.href),
		bodyContentFault,
	}
	const calls = createPublicPageCaller(context)
	switch (route.name) {
		case 'home':
		case 'page': {
			const slug = route.name === 'home' ? HOME_SLUG : paramOf(route.params['slug'])
			// The home page is drawn at `/` only.
			const drawable = route.name === 'home' || slugCase(slug) !== HOME_SLUG
			const [page, serving] = await Promise.all([
				calls.publicPages.getBySlug({ slug }),
				// By the slug the read finds the page by: in a slug's case.
				drawable
					? buildStamp().then((stamp) => pageServing(db, slugCase(slug), stamp))
					: null,
			])
			const drawing = serving?.drawing
			const current =
				page !== null
				&& drawing
				&& drawing.page.version === page.version
				&& drawing.page.slug === page.slug
				&& drawing.page.name === page.name
				&& drawing.page.imageUrl === page.imageUrl
			return {
				status: page === null && route.name === 'page' ? 404 : 200,
				head: { route: 'page', page },
				...(current && serving.publishedThemes
					? {
							drawn: {
								html: drawing.html,
								pageData: pageData(
									[[publicPageReads.page.queryKey({ slug }), page]],
									serving.publishedThemes,
								),
							},
						}
					: {}),
			}
		}
		case 'collection': {
			const slug = paramOf(route.params['collectionSlug'])
			const [collection, collectionPages, serving] = await Promise.all([
				calls.publicTags.getBySlug({ slug }),
				calls.publicPages.listByCollection({ collectionSlug: slug }),
				buildStamp().then((stamp) => collectionServing(db, slugCase(slug), stamp)),
			])
			const published = collection?.published === true
			const drawing = serving.drawing
			const current =
				published
				&& drawing
				&& drawing.fingerprint
					=== (await collectionFingerprint({ collection, collectionPages }))
			return {
				status: published ? 200 : 404,
				head: {
					route: 'collection',
					collection,
					collectionPages,
					open: url.searchParams.get('open'),
				},
				...(current && serving.publishedThemes
					? {
							drawn: {
								html: drawing.html,
								pageData: pageData(
									[
										[publicPageReads.collection.queryKey({ slug }), collection],
										[
											publicPageReads.collectionPages.queryKey({
												collectionSlug: slug,
											}),
											collectionPages,
										],
									],
									serving.publishedThemes,
								),
							},
						}
					: {}),
			}
		}
		default:
			return null
	}
}

// The data a drawing was drawn from, as the app takes it over (PublicPageData).
function pageData(
	reads: [queryKey: readonly unknown[], output: unknown][],
	themes: PublishedThemes,
): string {
	const queryClient = new QueryClient()
	for (const [queryKey, output] of reads) queryClient.setQueryData(queryKey, output)
	const data: PublicPageData = { queries: dehydrate(queryClient), themes }
	queryClient.clear()
	return superjson.stringify(data)
}
