// What an admin's tab and the drawing realm (realm.ts) send each other: a page or collection to draw,
// with the themes on, the site's saved data and its default page frame, and what came of it.
import type { ProblemSeen } from '#/problemReports/sendReport'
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
	siteData: NotCurrent['siteData']
	defaultFrame: NotCurrent['defaultFrame']
}

/** What came of a drawing: an outcome to store, with what it was drawn from, and what's wrong with
 * components' settings in it, to tell the admin; or nothing to store, and why, as a read that failed
 * would come out otherwise another time. With either, the bug in the browser it met, if any, which the
 * tab reports (problemReports/). */
export type DrawingAnswer = (
	| {
			kind: 'page'
			store: Pick<StorePage, 'pageId' | 'page' | 'frame' | 'outcome'>
			name: string
			settingsRefused: readonly string[]
	  }
	| {
			kind: 'collection'
			store: Pick<StoreCollection, 'tagId' | 'fingerprint' | 'frame' | 'outcome'>
			name: string
			settingsRefused: readonly string[]
	  }
	| { kind: 'nothing'; why: string }
) & { problem: ProblemSeen | null }
