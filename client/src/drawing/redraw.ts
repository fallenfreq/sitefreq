// An admin's tab keeps the site's drawings current (T-279): it asks the server what has no outcome
// for what it'd be drawn from now, draws that in a drawing realm (realm.ts), and stores each outcome
// through its own signed-in calls. Asked once the stylesheet's rebuild has settled (start.ts), and
// again after every change the tab makes, once it has been quiet a few seconds. What it misses (a
// tab closed) is never served, and is listed at the next admin's visit.
import { sendReport, type ProblemSeen } from '#/problemReports/sendReport'
import { pageStamp } from '#/services/designSaves'
import { logProblem } from '#/services/errors'
import { notify } from '#/services/toast'
import { trpc } from '#/trpc'
import { pagesInWords } from '@sitefreq/shared/pageNames'
import type { QueryClient } from '@tanstack/vue-query'
import { TRPCClientError } from '@trpc/client'
import type { DrawingAnswer, DrawingAsked, DrawingJob } from './messages'

// How long the tab is quiet after a change before it draws.
const QUIET_MS = 3000

// The longest a realm may take to start or to draw a page, after which it's taken as crashed:
// generous, as a drawing's reads go over the network first, each within its own time limit
// (realmCalls.ts).
const ANSWER_WITHIN = 60_000

// The realm's next answer. A realm that crashes, sends what can't be read, or takes too long is no
// answer.
function nextAnswer(realm: Worker, asked: DrawingAsked): Promise<DrawingAnswer> {
	return new Promise((answered, failed) => {
		const stop = () => {
			clearTimeout(late)
			realm.removeEventListener('message', onAnswer)
			realm.removeEventListener('messageerror', onUnreadable)
			realm.removeEventListener('error', onError)
		}
		const fail = (why: string) => {
			stop()
			failed(new Error(why))
		}
		const onAnswer = ({ data }: MessageEvent<DrawingAnswer>) => {
			stop()
			answered(data)
		}
		const onUnreadable = () => fail("The drawing realm's answer couldn't be read")
		const onError = (event: ErrorEvent) => fail(`The drawing realm stopped: ${event.message}`)
		const late = setTimeout(
			() => fail(`The drawing realm didn't answer within ${ANSWER_WITHIN / 1000} seconds`),
			ANSWER_WITHIN,
		)
		realm.addEventListener('message', onAnswer)
		realm.addEventListener('messageerror', onUnreadable)
		realm.addEventListener('error', onError)
		realm.postMessage(asked)
	})
}

// An outcome stored, and the admin told when there's no drawing. One the server refuses changed
// while it was drawn, and is listed again.
async function store(
	drawn: Exclude<DrawingAnswer, { kind: 'nothing' }>,
	asked: DrawingAsked,
	siteDataFingerprint: string,
) {
	const sent = { stamp: pageStamp(), publishedThemes: asked.themes, siteDataFingerprint }
	try {
		const stored =
			drawn.kind === 'page'
				? await trpc.drawings.storePage.mutate({ ...sent, ...drawn.store })
				: await trpc.drawings.storeCollection.mutate({ ...sent, ...drawn.store })
		if (stored.kind === 'refusal')
			notify({
				message: `${drawn.kind === 'page' ? 'The page' : 'The collection'} “${drawn.name}” couldn't be drawn for visitors: ${stored.why}`,
				variant: 'warning',
				duration: 0,
			})
	} catch (error) {
		if (error instanceof TRPCClientError && error.data?.code === 'CONFLICT') return
		throw error
	}
}

const startedRealm = () => new Worker(new URL('./realm.ts', import.meta.url), { type: 'module' })

// Draws and stores what isn't current, in one realm, which stops after. A realm that crashes on a
// drawing is stopped, records nothing for it, and the rest are drawn in a fresh one.
async function redrawNotCurrent(): Promise<void> {
	const answer = await trpc.drawings.notCurrent.query()
	const themes = answer.publishedThemes
	// A tab of another release leaves it to one of the running release, as the stylesheet's rebuild does.
	if (answer.releaseStamp !== pageStamp() || !themes) return
	const jobs: DrawingJob[] = [
		...answer.pages.map((page): DrawingJob => ({ kind: 'page', ...page })),
		...answer.collections.map((collection): DrawingJob => ({
			kind: 'collection',
			...collection,
		})),
	]
	if (jobs.length === 0) return
	let realm: Worker | null = null
	// Said once each, with the pages it's on: a page frame's is on all of them. So is a problem, which
	// would otherwise take a report a page from the few a page load sends (sendReport).
	const refusedOn = new Map<string, string[]>()
	const problemOn = new Map<string, { problem: ProblemSeen; slugs: string[] }>()
	try {
		for (const job of jobs) {
			realm ??= startedRealm()
			const { siteData, defaultFrame } = answer
			const asked = { job, themes, siteData, defaultFrame }
			let drawn: DrawingAnswer
			try {
				drawn = await nextAnswer(realm, asked)
			} catch (error) {
				// The realm crashed or hung: a bug, ours or a component's, that no one is told of.
				logProblem(error, `${job.slug} wasn't drawn`)
				realm.terminate()
				realm = null
				continue
			}
			// A bug the realm met, which only it could tell from the rest (realm.ts).
			if (drawn.problem) {
				const { problem } = drawn
				const key = `${problem.message}\n${problem.stack}`
				problemOn.set(key, {
					problem,
					slugs: [...(problemOn.get(key)?.slugs ?? []), job.slug],
				})
			}
			if (drawn.kind === 'nothing') console.warn(`${job.slug} wasn't drawn: ${drawn.why}`)
			else {
				for (const refused of drawn.settingsRefused)
					refusedOn.set(refused, [...(refusedOn.get(refused) ?? []), drawn.name])
				await store(drawn, asked, answer.siteDataFingerprint)
			}
		}
	} finally {
		realm?.terminate()
		for (const { problem, slugs } of problemOn.values())
			sendReport(
				`${slugs.join(', ')} ${slugs.length === 1 ? "wasn't" : "weren't"} drawn`,
				problem,
			)
		// Of those stored, though the rest failed: they aren't drawn again.
		for (const [refused, names] of refusedOn)
			notify({
				message: `${refused} It's on ${pagesInWords(names)}.`,
				variant: 'warning',
				duration: 0,
			})
	}
}

/** Draws what isn't current now, and again after every change made through the app's query client
 * (TanStack's mutation cache), once it has been quiet a few seconds. One run at a time: a change
 * during one runs another after it. */
export function keepDrawingsCurrent(queryClient: QueryClient): void {
	// Only in a build: in Vite's dev server the realm gets the page's own calls, which read with the
	// admin's cookie.
	if (import.meta.env.DEV) return
	let running = false
	let again = false
	const run = () => {
		if (running) {
			again = true
			return
		}
		running = true
		redrawNotCurrent()
			.catch((error: unknown) => logProblem(error, "The site's pages couldn't be drawn"))
			.finally(() => {
				running = false
				if (!again) return
				again = false
				run()
			})
	}
	let quiet: ReturnType<typeof setTimeout> | undefined
	queryClient.getMutationCache().subscribe((event) => {
		if (event.type !== 'updated' || event.action.type !== 'success') return
		clearTimeout(quiet)
		quiet = setTimeout(run, QUIET_MS)
	})
	run()
}
