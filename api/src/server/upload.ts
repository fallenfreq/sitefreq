// GET /uploads/<id>: an uploaded picture (T-302), from the site's picture storage. Its address is
// never reused and its file never changes, so browsers and Cloudflare's edge cache keep it. One
// that isn't there is never kept, as another data centre can take a minute to see a new one.
import { isPictureId } from '@sitefreq/shared/uploads'
import type { WaitUntil } from '../auth/sessions.js'
import { pictureStorage } from '../config/envs.js'
import type { StoredPictureFacts } from '../domain/pictures.js'
import type { ServerEnv } from './index.js'

const notThere = () =>
	new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } })

// An SVG is a document when it's opened by itself, and can hold a script: it runs nothing and fetches
// nothing, whatever it holds. Its own styles, and the pictures and fonts written into it, still show.
const POLICY =
	"default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; sandbox"

export async function upload(
	request: Request,
	env: ServerEnv,
	waitUntil: WaitUntil,
	pictureId: string,
): Promise<Response> {
	if (request.method !== 'GET' && request.method !== 'HEAD')
		return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
	const storage = pictureStorage(env)
	if (!storage || !isPictureId(pictureId)) return notThere()

	// Without what follows a `?`, which would make copies of one picture.
	const cacheKey = new URL(new URL(request.url).pathname, request.url)
	const cached = await caches.default.match(cacheKey)
	if (cached) return cached

	const { value, metadata } = await storage.getWithMetadata<StoredPictureFacts>(
		pictureId,
		'stream',
	)
	if (!value || !metadata) return notThere()
	const response = new Response(value, {
		headers: {
			'Content-Type': metadata.contentType,
			'Cache-Control': 'public, max-age=31536000, immutable',
			// Somebody's file on the site's own address: never read as anything but a picture.
			'X-Content-Type-Options': 'nosniff',
			'Content-Security-Policy': POLICY,
		},
	})
	waitUntil(caches.default.put(cacheKey, response.clone()))
	return response
}
