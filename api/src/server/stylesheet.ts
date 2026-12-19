import { STYLESHEET_PATH } from '@sitefreq/shared/stylesheet'
import { drizzle } from 'drizzle-orm/d1'
import { databaseError } from '../db.js'
import { readStoredStylesheet } from '../domain/siteDesign.js'

// GET /styles/sf-system (STYLESHEET_PATH) — the site's stored stylesheet, sent as it is: a request
// never builds it, as building it takes more CPU time than Cloudflare's free plan gives one.
// Cloudflare's edge cache keeps it as long as the browser's max-age, filled after the answer is
// sent.
//
// Never seeds or builds: a database with no stylesheet stored answers 500 until `pnpm seed:local`
// or `pnpm seed:live` stores one.

// Forgets Cloudflare's cached copy, so the next request here reads the newly stored one. The cache
// is the data centre's own: others keep theirs until it expires.
export async function dropCachedStylesheet(siteAddress: string): Promise<void> {
	await caches.default.delete(new URL(STYLESHEET_PATH, siteAddress))
}

// If-None-Match compares weakly (RFC 9110): Cloudflare marks the ETag weak (W/"…") when it
// compresses the response, and the header may list several tags.
function matchesEtag(request: Request, etag: string): boolean {
	const header = request.headers.get('If-None-Match')
	if (!header) return false
	const bare = (tag: string) => tag.trim().replace(/^W\//, '')
	return header === '*' || header.split(',').some((tag) => bare(tag) === bare(etag))
}

export async function stylesheet(
	request: Request,
	db: D1Database,
	waitUntil: (promise: Promise<unknown>) => void,
): Promise<Response> {
	try {
		// A 304 repeats the caching headers the 200 would send (RFC 9110 §15.4.5).
		const cacheHeaders = (etag: string) => ({
			ETag: etag,
			'Cache-Control': 'public, max-age=60',
		})

		const cacheKey = new URL(request.url)
		const edgeCache = caches.default
		const cached = await edgeCache.match(cacheKey)
		if (cached) {
			const cachedEtag = cached.headers.get('ETag')
			if (cachedEtag && matchesEtag(request, cachedEtag))
				return new Response(null, {
					status: 304,
					headers: cacheHeaders(cachedEtag),
				})
			return cached
		}

		const stored = await readStoredStylesheet(drizzle(db))
		if (!stored) {
			console.error('sf-system stylesheet: none stored')
			return new Response('/* sf-system stylesheet: none stored */', {
				status: 500,
				headers: { 'Content-Type': 'text/css; charset=utf-8' },
			})
		}
		const { css } = stored
		const etag = `"${stored.hash}"`

		if (matchesEtag(request, etag))
			return new Response(null, { status: 304, headers: cacheHeaders(etag) })

		const response = new Response(css, {
			status: 200,
			headers: {
				'Content-Type': 'text/css; charset=utf-8',
				...cacheHeaders(etag),
			},
		})

		waitUntil(edgeCache.put(cacheKey, response.clone()))
		return response
	} catch (error) {
		console.error('sf-system stylesheet error:', databaseError(error))
		return new Response('/* sf-system stylesheet: reading it failed */', {
			status: 500,
			headers: { 'Content-Type': 'text/css; charset=utf-8' },
		})
	}
}
