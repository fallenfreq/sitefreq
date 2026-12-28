// The reads each public page makes, by their cache keys, defined once: the browser keeps them under
// these keys, and a page drawn ahead brings its data under them. What each read returns is its
// procedure's output (`PublicPageReadOutputs`), which every copy of the call is held to. The calls
// themselves stay on their own side: the browser's through its tRPC client, the server's through
// its own caller.
import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server'
import type { AppRouter } from './appRouter.js'

type Inputs = inferRouterInputs<AppRouter>
type Outputs = inferRouterOutputs<AppRouter>

// The keys of the reads of pages end `false`: an admin's page keeps its own copy of the same read,
// with unpublished pages, under the key ending `true`.
export const publicPageReads = {
	/** A published page, by its slug; null when there's none. */
	page: {
		queryKey: ({ slug }: Inputs['publicPages']['getBySlug']) => ['page', slug, false] as const,
	},
	/** A collection, by its slug; null when there's none. */
	collection: {
		queryKey: ({ slug }: Inputs['publicTags']['getBySlug']) => ['tags', 'slug', slug] as const,
	},
	/** A collection's published pages, newest first, for its cards. */
	collectionPages: {
		queryKey: ({ collectionSlug }: Inputs['publicPages']['listByCollection']) =>
			['pages', 'collection', collectionSlug, false] as const,
	},
}

/** What each read returns: its procedure's output. */
export interface PublicPageReadOutputs {
	page: Outputs['publicPages']['getBySlug']
	collection: Outputs['publicTags']['getBySlug']
	collectionPages: Outputs['publicPages']['listByCollection']
}
