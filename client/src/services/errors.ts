import { problemSeen, sendReport } from '#/problemReports/sendReport'
import { isBrowserBug, noAnswer } from '#/services/failureKinds'
import { hostKeyLink, hostKeyWords } from '#/services/hostKey'
import { notify } from '#/services/toast'
import type { AppRouter } from '@sitefreq/api/appRouter'
import { COULD_NOT_LOAD } from '@sitefreq/shared/firstLoad'
import { TRPCClientError } from '@trpc/client'

// A field the server refused, named as the page labels it; any other goes by the input's own name.
const fieldNames: Record<string, string> = {
	name: 'Name',
	slug: 'Slug',
	title: 'Title',
	contentJson: 'Page content',
	tagIds: 'Tags',
	firstName: 'First name',
	lastName: 'Last name',
	displayName: 'Display name',
	nickname: 'Nickname',
	language: 'Preferred language',
	gender: 'Gender',
	email: 'New email address',
	code: 'Verification code',
	server: 'Server',
	port: 'Port',
	userName: 'User name',
	password: 'Password',
	fromName: 'From name',
	fromAddress: 'From address',
	addresses: 'Send to',
}

// What an error says on the page: the one place a failed call to the server, or an error nothing
// else words, is put into words, where translations would go. The server sends only what's safe
// to show (api/src/config/trpc.ts): its refusals in words, a refused input's issues field by
// field, and "Internal Server Error" for anything else.
export function errorMessage(error: unknown): string {
	if (isObject(error) && notLoaded.has(error)) return COULD_NOT_LOAD
	if (noAnswer(error)) return "Couldn't get an answer from the server. Please try again."
	if (!(error instanceof TRPCClientError)) return 'Something went wrong. Please try again.'
	const { data } = error as TRPCClientError<AppRouter>
	if (data?.code === 'INTERNAL_SERVER_ERROR')
		return 'Something went wrong on our side. Please try again.'
	if (data?.hostKey) {
		const link = hostKeyLink(data.hostKey)
		return `${hostKeyWords(data.hostKey)}${link ? ` ${link}.` : ''}`
	}
	if (data?.zodError) {
		const { formErrors, fieldErrors } = data.zodError
		// Keyed by the input's fields, which the server's type can't name for every route.
		const fields = Object.entries<string[] | undefined>(fieldErrors).flatMap(
			([field, messages]) =>
				(messages ?? []).map((message) => `${fieldNames[field] ?? field}: ${message}`),
		)
		return [...formErrors, ...fields].join('\n')
	}
	return error.message
}

// Errors already shown: a failed write passed on by its caller (the editor's Save), or code that
// couldn't load passed on by the router, isn't shown again.
const shown = new WeakSet<object>()

// Code that couldn't load (notifyNotLoaded): after every deploy, so not a bug, wherever else it's caught.
const notLoaded = new WeakSet<object>()

const isObject = (error: unknown): error is object => typeof error === 'object' && error !== null

/** An error in full in the console, after what failed if given, and reported (reportProblem). Each
 * place that catches an error it can't put right says it here. Code that couldn't load is logged
 * already, where it was shown. */
export function logProblem(error: unknown, problem?: string): void {
	if (isObject(error) && notLoaded.has(error)) return
	if (problem === undefined) console.error(error)
	else console.error(`${problem}:`, error)
	reportProblem(error, problem)
}

/** Reports an error for the site's logs (problemReports/) when it's a bug in the browser, and not code
 * that couldn't load. For one the console has already: logProblem says the rest. */
export function reportProblem(error: unknown, problem = 'Something went wrong'): void {
	if (isBrowserBug(error) && !(isObject(error) && notLoaded.has(error)))
		sendReport(problem, problemSeen(error))
}

// Code the site needs that couldn't load (Vite's event, start.ts): after a deploy, or the network.
// A refresh loads the newest version; it's never done by itself, so the editor asks first about
// unsaved edits (client/README.md, "New versions"). Shown once: a page a button goes to that
// then can't open (the list's New page) mustn't also say "Something went wrong. Please try
// again.", which would make it twice.
export function notifyNotLoaded(error: unknown): void {
	if (isObject(error)) {
		shown.add(error)
		notLoaded.add(error)
	}
	console.error(error)
	notify({
		message: COULD_NOT_LOAD,
		variant: 'warning',
		duration: 0,
		action: { label: 'Refresh', onClick: () => location.reload() },
	})
}

// An error in a toast, and in full in the console after what failed, if given: a read or a write
// that failed (config/queryClient.ts), what a component's code didn't catch and a promise of ours
// that failed with nothing waiting on it (start.ts).
export function notifyError(error: unknown, problem?: string): void {
	if (isObject(error)) {
		if (shown.has(error)) return
		shown.add(error)
	}
	logProblem(error, problem)
	notify({ message: errorMessage(error), variant: 'danger' })
}
