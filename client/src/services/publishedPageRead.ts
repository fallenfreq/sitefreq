// A published page with its content, read from the server's own address for it (T-306), which
// sends the content as stored: a call's answer would encode it again, which costs the server about
// 5 ms a megabyte. Made through the calls file (trpc.ts, and the drawing realm's realmCalls.ts),
// which adds its own rules. Public content, so it's read without the sign-in cookie.
import type { PublicPageReadOutputs } from '@sitefreq/api/publicPageReads'
import { SERVER_WORDS } from '@sitefreq/shared/appRoutes'
import { slugParts } from '@sitefreq/shared/slug'
import superjson from 'superjson'

/** A read the server didn't answer: the connection dropped (the cause, a TypeError, as fetch
 * reports it), the time limit ran out, or an answer other than the page or none came (Cloudflare's
 * own error page, or the server's failure), as a call's from before tRPC is. Worded and asked again
 * as a call with no answer is (services/errors.ts). */
export class NoAnswerError extends Error {}

/** The published page at this slug, or null when there's none; refused after `answerWithin`
 * milliseconds, which covers reading the answer too. */
export async function readPublishedPage(
	slug: string,
	answerWithin: number,
): Promise<PublicPageReadOutputs['page']> {
	const stop = new AbortController()
	const late = setTimeout(() => stop.abort(), answerWithin)
	let response: Response
	let text: string
	try {
		// Each of the slug's parts a part of the address, as a page's own address has them.
		const parts = slugParts(slug).map(encodeURIComponent).join('/')
		response = await fetch(`/${SERVER_WORDS.publishedPage}/${parts}`, {
			signal: stop.signal,
			credentials: 'omit',
		})
		text = await response.text()
	} catch (cause) {
		throw new NoAnswerError(`The page ${slug} couldn't be read`, { cause })
	} finally {
		clearTimeout(late)
	}
	if (!response.ok)
		throw new NoAnswerError(`The page ${slug} couldn't be read: ${response.status}`)
	return superjson.parse<PublicPageReadOutputs['page']>(text)
}
