import docs from '../../generated/maintainerDocs.js'
import { authFromEnv } from '../auth/index.js'
import type { WaitUntil } from '../auth/sessions.js'
import { errorForLogs } from '../errorForLogs.js'
import type { ServerEnv } from './index.js'

// GET /maintainer-docs/index.json lists the docs only maintainers read; GET
// /maintainer-docs/<path in docs/> gives one. Admins only: anyone else is told there's nothing
// here, as for an address that doesn't exist. The docs are in the server's bundle
// (api/scripts/maintainerDocs.ts), not among the site's files.

const notFound = () =>
	new Response('Not Found', { status: 404, headers: { 'Cache-Control': 'no-store' } })

const answer = (body: string, type: string) =>
	new Response(body, {
		headers: { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'private, no-store' },
	})

const DOCS = new Map(Object.entries(docs))

// `file` is the address's part after /maintainer-docs/.
export async function maintainerDocs(
	request: Request,
	env: ServerEnv,
	waitUntil: WaitUntil,
	file: string,
): Promise<Response> {
	if (request.method !== 'GET' && request.method !== 'HEAD') return notFound()
	try {
		const session = authFromEnv(env).forRequest(request, waitUntil)
		const user = await session.checkedUser()
		if (!user?.roles.includes('admin')) return notFound()

		if (file === 'index.json')
			return answer(
				JSON.stringify([...DOCS].map(([path, { title }]) => ({ file: path, title }))),
				'application/json',
			)
		const doc = DOCS.get(file)
		return doc ? answer(doc.source, 'text/markdown') : notFound()
	} catch (error) {
		console.error('Maintainer docs failed:', errorForLogs(error))
		return new Response('Internal Server Error', { status: 500 })
	}
}
