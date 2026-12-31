// The app's page, for every address the server doesn't answer itself (T-279): the site's page with
// this answer's nonce, title and security policy. A signed-out request for a public page (home, a
// page, a collection) also gets its head and status from its route's reads, and its drawing made
// ahead of time, with the data it was drawn from, while the drawing is current. Signed in, the app
// as it always was. Every answer has the site's saved data, which its header and footer show. A
// drawing's stored pieces are streamed in from the site's drawing storage (T-306), asked for only
// once it's current; one it can't give leaves the page answered undrawn. A page's old address
// (T-309) answers a move for good to the page, signed in or out.
import { STARTING_SITE_DATA } from '@sitefreq/shared/siteData'
import { slugCase } from '@sitefreq/shared/slug'
import { dehydrate, QueryClient } from '@tanstack/query-core'
import { drizzle } from 'drizzle-orm/d1'
import superjson from 'superjson'
import { authFromEnv, type RequestSession } from '../auth/index.js'
import type { WaitUntil } from '../auth/sessions.js'
import { drawingStorage } from '../config/envs.js'
import type { Context } from '../config/trpc.js'
import type { Db } from '../db.js'
import { collectionFingerprint } from '../domain/collectionFingerprint.js'
import { collectionServing, pageServing } from '../domain/drawings.js'
import { frameToSend, type FrameVersion, readDefaultFrame } from '../domain/pageFrames.js'
import { oldAddressTarget } from '../domain/pageOldAddresses.js'
import type { PublishedThemes } from '../domain/publishedThemes.js'
import { readSiteData, siteDataFingerprint } from '../domain/siteData/siteData.js'
import { errorForLogs } from '../errorForLogs.js'
import { createPublicPageCaller } from '../routes/publicPageCalls.js'
import { pageAddress, publicPageHead, type PublicPageHeadReads } from '../routes/publicPageHead.js'
import {
	HOME_SLUG,
	type PublicPageData,
	publicPageReads,
	type PublishedPage,
} from '../routes/publicPageReads.js'
import { type AppAddress, readAppAddresses } from './appAddresses.js'
import { bodyContentFault } from './bodyContent.js'
import { type CurrentDrawing, withStoredPieces } from './drawnPieces.js'
import type { ServerEnv, SiteServerSettings } from './index.js'
import { newNonce, pageDocument } from './pageDocument/document.js'
import { securityPolicy } from './pageDocument/policy.js'
import { readShell } from './pageDocument/shell.js'
import { publicPageAddresses, siteOrigin } from './siteAddresses.js'
import { serverStamp } from './stamp.js'
import { superjsonWithStoredJson } from './storedJson.js'
import { dropCachedStylesheet } from './stylesheet.js'
import { newMarker } from './textWithStreams.js'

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
	drawn?: CurrentDrawing
}

/** The app's page for this request. */
export async function appPage(
	request: Request,
	env: ServerEnv,
	settings: SiteServerSettings,
	waitUntil: WaitUntil,
): Promise<Response> {
	if (request.method !== 'GET' && request.method !== 'HEAD')
		return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
	const auth = authFromEnv(env)
	const signedIn = auth.cookies.session.read(request.headers.get('Cookie')) !== null
	const { policySources = {} } = settings
	const nonce = newNonce()
	const db = drizzle(env.DB)
	const url = new URL(request.url)
	// What the address is, as the app would show it (appAddresses.ts).
	const address = readAppAddresses(env.ASSETS).then(({ resolve }) => resolve(url.pathname))
	const [shell, [siteData, defaultFrame], answer, movedTo] = await Promise.all([
		readShell(env.ASSETS),
		Promise.all([readSiteData(db), readDefaultFrame(db)]).catch(noneOnFailedRead),
		signedIn
			? null
			: address
					.then((found) => publicPageAnswer(found, url, env, db, waitUntil))
					.catch(answerOnFailedReads),
		address.then(oldAddressRead(db)).catch(noMoveOnFailedRead),
	])
	if (movedTo !== null) return movedPage(movedTo, url)
	// A drawing shows the title and menu it was drawn with, and the page frame: current only while
	// they're the site's. A HEAD answer has no body, so nothing stored is asked for.
	const current =
		answer?.drawn
		&& siteData
		&& request.method !== 'HEAD'
		&& defaultFrame !== undefined
		&& (!answer.drawn.inDefaultFrame || isSameFrame(answer.drawn.drawnIn, defaultFrame))
		&& answer.drawn.siteDataFingerprint === (await siteDataFingerprint(siteData))
			? answer.drawn
			: null
	const drawn = current ? await withStoredPieces(drawingStorage(env), current) : null
	const origin = siteOrigin(auth.appOrigins, request)
	return pageDocument(
		shell,
		{
			nonce,
			policy: securityPolicy(
				nonce,
				signOutSources(env),
				policySources.forEveryone ?? {},
				signedIn ? (policySources.forSignedIn ?? {}) : {},
			),
			head: publicPageHead(answer?.head ?? { route: 'other' }, {
				title: (siteData?.platforms ?? STARTING_SITE_DATA).siteTitle,
				origin,
				addresses: publicPageAddresses,
			}),
			siteOrigin: origin,
			siteData: siteData?.json ?? null,
			...(defaultFrame === undefined ? {} : { defaultFrame }),
			status: answer?.status ?? 200,
			...(drawn ? { drawn } : {}),
			headersOnly: request.method === 'HEAD',
		},
		waitUntil,
	)
}

// The page is answered without it, titled as a new site's, and the app asks for it again.
function noneOnFailedRead(error: unknown): [null, undefined] {
	console.error(
		"The site's saved data and default page frame couldn't be read:",
		errorForLogs(error),
	)
	return [null, undefined]
}

// The page an address leads to as one of its old addresses; none for any other address.
const oldAddressRead = (db: Db) => (address: AppAddress) =>
	address.kind === 'page' ? oldAddressTarget(db, slugCase(address.slug)) : null

// The address is answered as it would be without a move: a page, or none.
function noMoveOnFailedRead(error: unknown): null {
	console.error("An old address couldn't be read:", errorForLogs(error))
	return null
}

// A move for good to the page at its address now, with the request's query. Not kept by the browser
// for good, as a 301 otherwise is: a page may take the old address later.
const movedPage = (slug: string, url: URL) =>
	new Response(null, {
		status: 301,
		headers: {
			Location: pageAddress(slug, publicPageAddresses) + url.search,
			'Cache-Control': 'no-cache',
		},
	})

const isSameFrame = (one: FrameVersion | null, other: FrameVersion | null) =>
	one?.pageId === other?.pageId && one?.version === other?.version

// A public page whose reads failed is answered as any other address: the app reads again, and says
// so if it fails too. (An address that can't be a slug isn't a failure: the reads find nothing.)
function answerOnFailedReads(error: unknown): PublicPageAnswer | null {
	console.error("A public page's reads failed:", errorForLogs(error))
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

// A public page's status, head and drawing, from its route's reads; 404 where no page is; none for
// any other address.
async function publicPageAnswer(
	address: AppAddress,
	url: URL,
	env: ServerEnv,
	db: Db,
	waitUntil: WaitUntil,
): Promise<PublicPageAnswer | null> {
	const buildStamp = () => serverStamp(env.ASSETS)
	const context: Context = {
		db,
		session: signedOut,
		env,
		buildStamp,
		appAddresses: () => readAppAddresses(env.ASSETS),
		dropCachedStylesheet: () => dropCachedStylesheet(url.href),
		bodyContentFault,
		waitUntil,
	}
	const calls = createPublicPageCaller(context)
	switch (address.kind) {
		case 'home':
		case 'page': {
			const slug = address.kind === 'home' ? HOME_SLUG : address.slug
			// The home page is drawn at `/` only.
			const drawable = address.kind === 'home' || slugCase(slug) !== HOME_SLUG
			const [page, serving] = await Promise.all([
				calls.publicPages.getBySlug({ slug }),
				// By the slug the read finds the page by: in a slug's case.
				drawable
					? buildStamp().then((stamp) => pageServing(db, slugCase(slug), stamp))
					: null,
			])
			const drawing = serving?.drawing
			// Of the version the drawing's content was read at (pageServing).
			const current =
				page !== null
				&& drawing
				&& drawing.page.version === page.version
				&& drawing.page.slug === page.slug
				&& drawing.page.name === page.name
				&& drawing.page.imageUrl === page.imageUrl
			const themes = serving?.publishedThemes
			// Where the content, as stored, is streamed in.
			const marker = newMarker()
			return {
				status: page === null && address.kind === 'page' ? 404 : 200,
				head: { route: 'page', page },
				...(current && themes
					? {
							drawn: {
								frame: drawing.frame,
								partKey: drawing.partKey,
								siteDataFingerprint: drawing.siteDataFingerprint,
								drawnIn: drawing.drawnIn,
								inDefaultFrame: !page.isFrame && drawing.chosenFrame === null,
								// The page as the browser reads it (PublishedPage), the marker where its
								// content goes.
								pageData: {
									text: superjsonWithStoredJson((stored) =>
										pageData(
											[
												[
													publicPageReads.page.queryKey({ slug }),
													{
														...page,
														content: stored(marker),
														frame: frameToSend(
															drawing.chosenFrame,
															stored,
														),
													} satisfies PublishedPage,
												],
											],
											themes,
										),
									),
									stored: { key: drawing.contentKey, marker },
								},
							},
						}
					: {}),
			}
		}
		case 'collection': {
			const { slug } = address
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
								frame: drawing.frame,
								partKey: drawing.partKey,
								siteDataFingerprint: drawing.siteDataFingerprint,
								drawnIn: drawing.drawnIn,
								inDefaultFrame: true,
								pageData: {
									text: superjson.stringify(
										pageData(
											[
												[
													publicPageReads.collection.queryKey({ slug }),
													collection,
												],
												[
													publicPageReads.collectionPages.queryKey({
														collectionSlug: slug,
													}),
													collectionPages,
												],
											],
											serving.publishedThemes,
										),
									),
								},
							},
						}
					: {}),
			}
		}
		case 'none':
			return { status: 404, head: { route: 'other' } }
		case 'app':
			return null
	}
}

// The data a drawing was drawn from, as the app takes it over.
function pageData(
	reads: [queryKey: readonly unknown[], output: unknown][],
	themes: PublishedThemes,
): PublicPageData {
	const queryClient = new QueryClient()
	for (const [queryKey, output] of reads) queryClient.setQueryData(queryKey, output)
	const data: PublicPageData = { queries: dehydrate(queryClient), themes }
	queryClient.clear()
	return data
}
