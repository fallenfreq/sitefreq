import { createWebHistory, type RouterHistory } from 'vue-router'

/**
 * vue-router's web history, with `#` entries numbered. A `#` that adds an entry reaches the router
 * as a popstate with no state, and the router gives the entry the number of the one before it, so
 * any step across it lands short (vuejs/router#1314). Before the router hears that popstate, this
 * makes its current state that of an entry after the one before, which the router then builds the
 * entry's state from, as it does for any popstate with no state. Drop it once vue-router numbers
 * these itself, or for its Navigation API router (vuejs/router#2551) once the browser floor
 * reaches Safari 26.2.
 */
export function createNumberedWebHistory(base?: string): RouterHistory {
	const numberEntry = ({ state }: PopStateEvent) => {
		if (state !== null) return
		const from = routerHistory.location
		const path = location.pathname.slice(routerHistory.base.length) || '/'
		const to = path + location.search + location.hash
		// The browser reuses the entry for a link to the address shown; a bare `#` is left out of
		// `to` and `from`, and out of the address once seen, so one there is new.
		if (to === from && !location.href.endsWith('#')) return
		// The router builds the state it stores from `back`, `forward` and `position` of its current
		// state, read live, so changing them here numbers the entry.
		const fromState = routerHistory.state
		Object.assign(fromState, {
			back: from,
			forward: null,
			position: Number(fromState['position']) + 1,
		})
	}
	// Added before the router's own listener, so it runs first.
	window.addEventListener('popstate', numberEntry)
	const routerHistory = createWebHistory(base)
	const destroy = routerHistory.destroy
	routerHistory.destroy = () => {
		window.removeEventListener('popstate', numberEntry)
		destroy()
	}
	return routerHistory
}
