// GET /page-content/<slug>, each of the slug's parts a part of the address
// (`/page-content/about/team`): a published page with its content, as a visitor's browser reads it
// (T-306). Its own address rather than a call: a page's content is stored as JSON text, and a call's
// answer would encode it again as a string inside its own JSON, which on Cloudflare costs about 5 ms
// a megabyte. Here the stored text goes into the answer as it is (storedJson.ts). Its details are
// `publicPages.getBySlug`'s, found by the same address rule, read with the content in one query so
// both are of one version, and so is the page frame it chose (T-300).
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import superjson from 'superjson'
import { platformEnv } from '../config/envs.js'
import { frameColumns, frameInRow, frames, frameToSend } from '../domain/pageFrames.js'
import { errorForLogs } from '../errorForLogs.js'
import { pageAddress, publishedPageColumns } from '../routes/pages/router.js'
import { sitePages } from '../schemas/page.js'
import type { ServerEnv } from './index.js'
import { superjsonWithStoredJson } from './storedJson.js'

const headers = {
	'Content-Type': 'application/json; charset=utf-8',
	// It changes whenever the page is saved.
	'Cache-Control': 'no-cache',
	// What an author wrote, on the site's own address: never read as anything but JSON.
	'X-Content-Type-Options': 'nosniff',
}

// The slug the address's parts name, by the rule `getBySlug` reads by; null when it can't be one.
function slugIn(parts: readonly string[]): string | null {
	let text: string
	try {
		text = parts.map(decodeURIComponent).join('/')
	} catch {
		return null
	}
	return pageAddress.parse({ slug: text }).slug
}

export async function publishedPage(
	request: Request,
	env: ServerEnv,
	parts: readonly string[],
): Promise<Response> {
	if (request.method !== 'GET' && request.method !== 'HEAD')
		return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
	// No body, so nothing is read: a page or none, the answer is the same.
	if (request.method === 'HEAD') return new Response(null, { headers })
	// None is an answer, as `getBySlug`'s null is, not a fault: a site's first visit asks for its home
	// page before there is one. That an address shows no page is the document's 404 (appPage.ts).
	const none = () => new Response(superjson.stringify(null), { headers })
	const slug = slugIn(parts)
	if (slug === null) return none()
	try {
		const db = drizzle(platformEnv(env).DB)
		const page = await db
			.select({
				...publishedPageColumns,
				contentJson: sitePages.contentJson,
				...frameColumns,
			})
			.from(sitePages)
			.leftJoin(frames, eq(frames.pageId, sitePages.frameId))
			.where(and(eq(sitePages.slug, slug), eq(sitePages.published, true)))
			.get()
		if (!page) return none()
		const { contentJson, framePageId, frameVersion, frameContentJson, ...details } = page
		const frame = frameInRow({ framePageId, frameVersion, frameContentJson })
		return new Response(
			superjsonWithStoredJson((stored) => ({
				...details,
				content: stored(contentJson),
				frame: frameToSend(frame, stored),
			})),
			{ headers },
		)
	} catch (error) {
		console.error("A published page couldn't be read:", errorForLogs(error))
		return new Response('Internal Server Error', { status: 500 })
	}
}
