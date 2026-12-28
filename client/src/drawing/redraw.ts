// An admin's tab keeps the site's drawings current (T-279): it asks the server what has no outcome
// for what it'd be drawn from now, draws that in a drawing realm (realm.ts), and stores each outcome
// through its own signed-in calls. Asked once the stylesheet's rebuild has settled (start.ts), and
// again after every change the tab makes, once it has been quiet a few seconds. What it misses (a
// tab closed) is never served, and is listed at the next admin's visit.
import { pageStamp } from '#/services/designSaves'
import { notify } from '#/services/toast'
import { trpc } from '#/trpc'
import type { QueryClient } from '@tanstack/vue-query'
import { TRPCClientError } from '@trpc/client'
import type { DrawingAnswer, DrawingAsked, DrawingJob, RealmReady } from './messages'

// How long the tab is quiet after a change before it draws.
const QUIET_MS = 3000

// The longest a realm may take to start or to draw a page, after which it's taken as crashed:
// generous, as a drawing's reads go over the network first, each within its own time limit
// (realmCalls.ts).
const ANSWER_WITHIN = 60_000

// The realm's next answer. A realm that crashes, sends what can't be read, or takes too long is no
// answer.
function nextAnswer<Answer>(realm: Worker, asked?: DrawingAsked): Promise<Answer> {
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
		const onAnswer = ({ data }: MessageEvent<Answer>) => {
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
		if (asked) realm.postMessage(asked)
	})
}

// An outcome stored, and the admin told when there's no drawing. One the server refuses changed
// while it was drawn, and is listed again.
async function store(drawn: Exclude<DrawingAnswer, { kind: 'nothing' }>, asked: DrawingAsked) {
	const sent = { stamp: pageStamp(), publishedThemes: asked.themes }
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

// A realm started and ready to draw; none where it can't draw (Vite's dev server).
async function startedRealm(): Promise<Worker | null> {
	const realm = new Worker(new URL('./realm.ts', import.meta.url), { type: 'module' })
	try {
		const ready = await nextAnswer<RealmReady>(realm)
		if (ready.kind === 'ready') return realm
		console.info(ready.why)
	} catch (error) {
		realm.terminate()
		throw error
	}
	realm.terminate()
	return null
}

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
	try {
		for (const job of jobs) {
			realm ??= await startedRealm()
			if (!realm) return
			const asked = { job, themes }
			let drawn: DrawingAnswer
			try {
				drawn = await nextAnswer<DrawingAnswer>(realm, asked)
			} catch (error) {
				console.warn(`${job.slug} wasn't drawn:`, error)
				realm.terminate()
				realm = null
				continue
			}
			if (drawn.kind === 'nothing') console.warn(`${job.slug} wasn't drawn: ${drawn.why}`)
			else await store(drawn, asked)
		}
	} finally {
		realm?.terminate()
	}
}

/** Draws what isn't current now, and again after every change made through the app's query client
 * (TanStack's mutation cache), once it has been quiet a few seconds. One run at a time: a change
 * during one runs another after it. */
export function keepDrawingsCurrent(queryClient: QueryClient): void {
	let running = false
	let again = false
	const run = () => {
		if (running) {
			again = true
			return
		}
		running = true
		redrawNotCurrent()
			.catch((error: unknown) => console.error("The site's pages couldn't be drawn:", error))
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
