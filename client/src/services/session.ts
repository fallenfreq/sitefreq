import { logProblem } from '#/services/errors'
import { connectionDropped } from '#/services/failureKinds'
import { trpc } from '#/trpc'
import type { AppRouter } from '@sitefreq/api/appRouter'
import type { inferRouterOutputs } from '@trpc/server'
import { computed, shallowRef } from 'vue'

// Who's signed in (docs/auth.md, "Client"). Our server holds the sign-in: the page only asks it
// who you are, and leaves for /auth/ to sign in or out. Every tab shares it (a cookie), so a new
// tab is signed in too. Plain functions, like toast.ts.

const current = shallowRef<inferRouterOutputs<AppRouter>['session']['get']>(null)

/**
 * Whether you're signed in, as a computed ref: false until the server has said
 * (`whenSignInKnown`), and when your session ends.
 */
export const signedIn = computed(() => current.value !== null)
/**
 * Whether you're signed in with a role (`admin`). It reads what the server has said, so in a
 * computed or a template it follows sign-in as `signedIn` does.
 */
export const hasRole = (role: string): boolean => current.value?.roles.includes(role) ?? false

let known: Promise<boolean> | undefined
// What the server says waits for this: a page drawn ahead of time is drawn signed out, and the app's
// first render must draw it the same (T-279).
let appliedAfter: Promise<unknown> = Promise.resolve()

/** Holds what the server says about sign-in until `ready` settles (the app has taken over a page
 * drawn ahead of time). For the app's start, not sites. */
export function holdSignInUntil(ready: Promise<unknown>): void {
	appliedAfter = ready
}

// Who's signed in, asked once more a second later if the connection dropped, as reads are
// (config/queryClient.ts).
const ask = () =>
	trpc.session.get.query().catch(async (error: unknown) => {
		if (!connectionDropped(error)) throw error
		await new Promise((wait) => setTimeout(wait, 1000))
		return trpc.session.get.query()
	})

/**
 * Settles once the server has said whether you're signed in: one question, asked at startup,
 * and again by the next page that needs it if that one failed. Never rejects; false if there was
 * no answer, which isn't the same as signed out (a page that needs sign-in mustn't send you round
 * to sign in again and again).
 */
export function whenSignInKnown(): Promise<boolean> {
	known ??= ask().then(
		async (answer) => {
			await appliedAfter
			current.value = answer
			return true
		},
		(error) => {
			logProblem(error, "Couldn't tell whether you're signed in")
			known = undefined
			return false
		},
	)
	return known
}

/**
 * Leaves the page to sign in, then comes back.
 * @param returnTo The address to come back to.
 * @param options How to sign in.
 * @param options.recent You prove who you are again unless you did in the last few minutes
 * (before a sensitive change).
 */
export function signIn(returnTo: string, { recent = false } = {}): void {
	location.assign(signInAddress(returnTo, recent))
}

// For the router, not sites: sign-in takes the tab's first page's place in its history, as a
// server's redirect would, so Back from sign-in goes to the page before, not to one never drawn.
export function signInInPlaceOfPage(returnTo: string): void {
	location.replace(signInAddress(returnTo, false))
}

function signInAddress(returnTo: string, recent: boolean): string {
	return `/auth/login?${new URLSearchParams({ returnTo, ...(recent ? { recent: '1' } : {}) })}`
}

/**
 * Signs out here and at the provider, then home. A form, so it's a page load our server answers.
 */
export function signOut(): void {
	const form = document.createElement('form')
	form.method = 'post'
	form.action = '/auth/logout'
	document.body.appendChild(form)
	form.submit()
}

/** The server no longer knows you: your session ended (trpc.ts). */
export function signedOut() {
	current.value = null
}
