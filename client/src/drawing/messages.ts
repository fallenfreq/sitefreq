// What an admin's tab and the drawing realm (realm.ts) send each other: a page or collection to draw,
// with the themes on, and what came of it.
import type { AppRouter } from '@sitefreq/api/appRouter'
import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server'

type NotCurrent = inferRouterOutputs<AppRouter>['drawings']['notCurrent']
type StorePage = inferRouterInputs<AppRouter>['drawings']['storePage']
type StoreCollection = inferRouterInputs<AppRouter>['drawings']['storeCollection']

/** The themes on, as the stylesheet says. */
export type DrawnThemes = NonNullable<NotCurrent['publishedThemes']>

/** A page or collection to draw, as the "not current" query lists it. */
export type DrawingJob =
	| ({ kind: 'page' } & NotCurrent['pages'][number])
	| ({ kind: 'collection' } & NotCurrent['collections'][number])

/** What the tab asks the realm to draw. */
export interface DrawingAsked {
	job: DrawingJob
	themes: DrawnThemes
}

/** What came of a drawing: an outcome to store, with what it was drawn from; or nothing to store,
 * and why, as a read that failed would come out otherwise another time. */
export type DrawingAnswer =
	| { kind: 'page'; store: Pick<StorePage, 'pageId' | 'page' | 'outcome'>; name: string }
	| {
			kind: 'collection'
			store: Pick<StoreCollection, 'tagId' | 'fingerprint' | 'outcome'>
			name: string
	  }
	| { kind: 'nothing'; why: string }

/** What the realm says once it has started: whether it can draw here. */
export type RealmReady = { kind: 'ready' } | { kind: 'cant-draw'; why: string }
