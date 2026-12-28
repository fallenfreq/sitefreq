// /sitemap.xml and /robots.txt, made from what the site has published (T-279), for search engines.
// A site's own file of either name wins, as any file does: it's served before the server is asked.
import { drizzle } from 'drizzle-orm/d1'
import { authFromEnv } from '../auth/index.js'
import { publishedAddresses } from '../domain/publishedAddresses.js'
import { pageAddress } from '../routes/publicPageHead.js'
import { readAppAddresses } from './appAddresses.js'
import type { ServerEnv } from './index.js'
import { publicPageAddresses, siteOrigin } from './siteAddresses.js'

const escaped = (text: string) =>
	text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&apos;')

/** The sitemap or the robots file, at the site's own address (the first of `APP_ORIGINS`). */
export async function crawlerFile(
	name: 'sitemap.xml' | 'robots.txt',
	request: Request,
	env: ServerEnv,
): Promise<Response> {
	if (request.method !== 'GET' && request.method !== 'HEAD')
		return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
	const origin = siteOrigin(authFromEnv(env).appOrigins, request)
	const text = name === 'robots.txt' ? robots(origin) : await sitemap(origin, env)
	return new Response(request.method === 'HEAD' ? null : text, {
		headers: {
			'Content-Type':
				name === 'robots.txt'
					? 'text/plain; charset=utf-8'
					: 'application/xml; charset=utf-8',
			'Cache-Control': 'no-cache',
		},
	})
}

const robots = (origin: string) =>
	`User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', origin).href}\n`

// The home page at `/`, every other published page at its own address, and each published
// collection. A page whose address a code page has taken isn't at its address (appAddresses.ts).
async function sitemap(origin: string, env: ServerEnv): Promise<string> {
	const [{ pages, collections }, addresses] = await Promise.all([
		publishedAddresses(drizzle(env.DB)),
		readAppAddresses(env.ASSETS),
	])
	const entry = (path: string, changed?: Date | null) =>
		`<url><loc>${escaped(new URL(path, origin).href)}</loc>${
			changed ? `<lastmod>${changed.toISOString()}</lastmod>` : ''
		}</url>`
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...pages
			.filter(({ slug }) => !addresses.takenBy(slug))
			.map(({ slug, updatedAt }) => entry(pageAddress(slug, publicPageAddresses), updatedAt)),
		...collections.map(({ slug }) => entry(publicPageAddresses.collection(slug))),
		'</urlset>',
		'',
	].join('\n')
}
