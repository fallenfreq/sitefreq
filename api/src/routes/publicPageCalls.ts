// The server's own calls of a public page's reads (publicPageReads.ts), through tRPC's server-side
// caller: what a visitor's page asks for, asked for by the server itself.
import { createCallerFactory, router } from '../config/trpc.js'
import { publicPagesRouter } from './pages/router.js'
import { publicTagsRouter } from './tags/router.js'

/** A caller of the public pages' and collections' reads, with the context it's given. */
export const createPublicPageCaller = createCallerFactory(
	router({ publicPages: publicPagesRouter, publicTags: publicTagsRouter }),
)
