// The reads each public page makes, by their cache keys, defined once: the browser keeps them under
// these keys, and a page drawn ahead brings its data under them. What each read returns
// (`PublicPageReadOutputs`) is its procedure's output, or for a page, the server's own address for it
// (`PublishedPage`), which every copy of the read is held to. The reads themselves stay on their own
// side: the browser's through its calls file (trpc.ts), the server's through its own caller.
import { slugParts } from '@sitefreq/shared/slug'
import type { DehydratedState } from '@tanstack/query-core'
import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server'
import type { RouteLocationNamedRaw } from 'vue-router'
import type { PageFrame } from '../domain/pageFrames.js'
import type { PublishedThemes } from '../domain/publishedThemes.js'
import type { AppRouter } from './appRouter.js'

export type { PageFrame }

type Inputs = inferRouterInputs<AppRouter>
type Outputs = inferRouterOutputs<AppRouter>

/** The slug of the home page, which is drawn at `/`. */
export const HOME_SLUG = 'home'

/** The addresses of the pages a visitor can be answered with drawn ahead of time, as Vue Router
 * reads them: the client's routes and the server's answer both match them (T-279). */
export const publicPagePaths = {
	/** The home page. */
	home: '/',
	/** A published page by its slug, below any fixed address (server/appAddresses.ts). The home
	 * page is drawn at `/` only. Its slug may have several parts (`/about/team`), as Vue Router's
	 * repeatable parameter matches them: written by `pageLink`, read back by `slugOfParts`. */
	page: '/:slug+',
	/** A collection by its slug. */
	collection: '/c/:collectionSlug',
} as const

/** A made page at its own address, by the route named for it (as the keys above name them): from
 * its slug's parts, as from a whole slug Vue Router would write its `/` as `%2F`. */
export const pageLink = (slug: string): RouteLocationNamedRaw => ({
	name: 'page',
	params: { slug: slugParts(slug) },
})

/** A slug from its route parameter as Vue Router matched it: a page's parts joined with `/` (at
 * its own address or the editor's), a collection's as it is. */
export const slugOfParts = (param: string | readonly string[] | undefined): string =>
	typeof param === 'string' ? param : (param ?? []).join('/')

// The keys of the reads of pages end `false`: an admin's page keeps its own copy of the same read,
// with unpublished pages, under the key ending `true`.
export const publicPageReads = {
	/** The default page frame, which every answer of the server's comes with; null where there's none. */
	defaultFrame: { queryKey: () => ['page-frame', 'default'] as const },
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

/** A published page as a visitor's browser reads it, from the server's own address for it
 * (server/publishedPage.ts): its details, as `publicPages.getBySlug` gives them, its content as
 * stored, parsed, and the page frame it chose, none being the default. The content isn't typed further:
 * the page's renderer checks it. */
export type PublishedPage = NonNullable<Outputs['publicPages']['getBySlug']> & {
	content: unknown
	frame: PageFrame | null
}

/** What each read returns: a page, as its own address answers it; the rest, its procedure's
 * output. */
export interface PublicPageReadOutputs {
	defaultFrame: PageFrame | null
	page: PublishedPage | null
	collection: Outputs['publicTags']['getBySlug']
	collectionPages: Outputs['publicPages']['listByCollection']
}

/** What a page drawn ahead of time comes with (T-279), written by superjson: the data it was drawn
 * from, its reads under their query keys as TanStack Query's own dehydrated state, and the themes it
 * was drawn with, which the app's first render uses. */
export interface PublicPageData {
	queries: DehydratedState
	themes: PublishedThemes
}
