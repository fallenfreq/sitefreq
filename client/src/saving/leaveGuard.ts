import { cancelModal, showConfirm } from '#/services/promptModal'
import { onBeforeUnmount } from 'vue'
/* eslint-disable no-restricted-imports -- the one place that uses vue-router's own guards */
import {
	onBeforeRouteLeave,
	onBeforeRouteUpdate,
	useRoute,
	useRouter,
	type RouteLocationNormalized,
} from 'vue-router'
/* eslint-enable no-restricted-imports */

/** What a page says of the work leaving it would lose. */
export interface UnsavedWork {
	/** Whether leaving now would lose something. */
	hasUnsaved: () => boolean
	/** The save under way, from its press to its end, saved or not (the page says which), or null:
	 * leaving waits for it, then asks only about what's still unsaved. */
	saveUnderWay: () => Promise<void> | null
	/** What's asked before leaving, answered Leave or Cancel. */
	question: string
	/** For a view that opens a thing of its own at each address (the editor's pages), which moves
	 * between its addresses don't leave. Without it, none of them does. */
	addresses?: {
		/** Whether a move is to a place on what's shown (a `#`). */
		isPlaceOnShown: (to: RouteLocationNormalized, from: RouteLocationNormalized) => boolean
		/** Whether an address is what's shown, just given it by its first save. */
		isShown: (to: RouteLocationNormalized) => boolean
	}
}

/**
 * Asks before the page is left with unsaved work: by a link, by Back or Forward, by closing the tab
 * or reloading. Called in the setup of the page's view, or of a component in it, once a page: each
 * would ask its own question.
 */
export function useLeaveGuard({
	hasUnsaved,
	saveUnderWay,
	question,
	addresses,
}: UnsavedWork): void {
	const route = useRoute()
	const router = useRouter()
	// Where the browser's history is, which vue-router follows.
	const routerHistory = router.options.history
	// Ends what's listened for when the page closes.
	const closed = new AbortController()

	// A move away that must wait for a save or ask is refused at once, so the address stays on the
	// page shown (vue-router takes a Back or Forward back), and held: only the newest, which Leave
	// makes again. `at` is a Back or Forward's place in the history.
	let held: { to: string; at: number | null } | null = null
	onBeforeUnmount(() => {
		closed.abort()
		held = null
	})
	// The held move's question is on screen.
	let asking = false
	// The held move being made again, which goes.
	let goingAgain: string | null = null

	function mayLeave(to: RouteLocationNormalized) {
		const again = to.fullPath === goingAgain
		goingAgain = null
		if (again || (!saveUnderWay() && !hasUnsaved())) return true
		const deciding = held !== null
		// Back and Forward have moved the history to `to` already; a link hasn't.
		held = {
			to: to.fullPath,
			at: routerHistory.location === to.fullPath ? historyPlace() : null,
		}
		if (!deciding) void decide()
		return false
	}

	function mayMove(to: RouteLocationNormalized, from: RouteLocationNormalized) {
		// A place on the page shown is newer than a held move, which it drops: the page stays.
		if (!addresses || addresses.isPlaceOnShown(to, from)) {
			goingAgain = null
			held = null
			if (asking) cancelModal()
			return true
		}
		if (addresses.isShown(to)) {
			goingAgain = null
			return true
		}
		return mayLeave(to)
	}

	async function decide() {
		// A save under way finishes first, so what it stores isn't asked about.
		await saveUnderWay()
		if (held && hasUnsaved()) {
			asking = true
			const leave = await showConfirm(question, { okText: 'Leave' })
			asking = false
			if (!leave) held = null
		}
		const move = held
		held = null
		if (!move) return
		// A Back or Forward is made again once the step taken back has landed (made meanwhile, it was
		// lost in Chrome and went a page too far in WebKit). A move held meanwhile is newer: it decides.
		if (move.at !== null) await historyOnPage()
		if (held) return
		const here = historyPlace()
		goingAgain = move.to
		if (move.at === null || here === null) router.push(move.to)
		else if (move.at !== here) router.go(move.at - here)
	}

	// Where the history is, by vue-router's count of its entries.
	const historyPlace = () => {
		const { position } = routerHistory.state
		return typeof position === 'number' ? position : null
	}
	// Finishes once the history is on the page shown, unless the page closes first.
	const historyOnPage = () =>
		new Promise<void>((done) => {
			const check = () => {
				if (routerHistory.location !== route.fullPath) return
				window.removeEventListener('popstate', check)
				done()
			}
			window.addEventListener('popstate', check, { signal: closed.signal })
			check()
		})

	onBeforeRouteLeave(mayMoveOut)
	onBeforeRouteUpdate(mayMove)
	// Closing the tab or reloading: the browser asks, in its own words.
	window.addEventListener(
		'beforeunload',
		(event) => {
			if (hasUnsaved()) event.preventDefault()
		},
		{ signal: closed.signal },
	)

	// Leaving the route, which one of the view's own addresses may be too (the editor has two routes).
	function mayMoveOut(to: RouteLocationNormalized, from: RouteLocationNormalized) {
		return addresses ? mayMove(to, from) : mayLeave(to)
	}
}
