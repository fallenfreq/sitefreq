// The data a page drawn ahead of time came with counts as fresh for its first minute, by the
// visitor's own clock (T-279), so taking over the page doesn't read it again: TanStack Query's SSR
// advice. Only when the page came from the server for this visit: one the browser kept (Back, a
// cached copy) may be any age. Everything else is as the query client says.
import { hydrate, type DehydratedState, type QueryClient } from '@tanstack/vue-query'

const FRESH_FOR = 60_000

// Whether this visit's page came over the network: Navigation Timing's transferSize is 0 for one
// the browser took from its cache.
const fetchedForThisVisit = () =>
	performance
		.getEntriesByType('navigation')
		.some((entry) => entry instanceof PerformanceNavigationTiming && entry.transferSize > 0)

/** Puts the page's data in the query client, fresh while the page is under a minute old and came
 * from the server for this visit. */
export function hydrateFreshData(queryClient: QueryClient, queries: DehydratedState): void {
	hydrate(queryClient, queries)
	if (!fetchedForThisVisit()) return
	const fromPage = new Set(queries.queries.map(({ queryHash }) => queryHash))
	const defaults = queryClient.getDefaultOptions()
	queryClient.setDefaultOptions({
		...defaults,
		queries: {
			...defaults.queries,
			staleTime: (query) =>
				fromPage.has(query.queryHash) && performance.now() < FRESH_FOR ? Infinity : 0,
		},
	})
}
