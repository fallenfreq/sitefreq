import { designSaveFrom, pageStamp } from '#/services/designSaves'
import { setUpDesign } from '#/services/designSetup'
import { errorMessage, logProblem } from '#/services/errors'
import { showStoredStylesheet } from '#/services/pageStylesheet'
import { reloadSiteThemes } from '#/services/siteThemes'
import { buildInPage } from '#/services/stylesheetBuild'
import { notify } from '#/services/toast'
import { trpc } from '#/trpc'
import type { Severity, StoredWarnings } from '@sitefreq/api/buildWarnings'
import type { QueryClient } from '@tanstack/vue-query'
import { TRPCClientError } from '@trpc/client'

// The rebuild after an update (T-201): an admin's page asks whether the stored stylesheet was built
// by the release running now, and if not, builds it and its token list here from the design and
// sends them to be stored, with what the build warned about. A build that stops is stored as
// stopped, so pages don't build again until the design or the release changes; the stored
// stylesheet stays. Every admin page says why this release's build stopped, or that the stored
// stylesheet's build found errors, or only warnings (T-206, T-320, start.ts).

/** Rebuilds the stylesheet if the release running now didn't build it, once the design is set up if
 * the site is new, and says the worst the build of the one stored found: an error, a warning, or
 * nothing. The app's query client reads the themes again after. Never rejects. */
export async function rebuildStylesheetIfDue(
	queryClient: QueryClient,
): Promise<Severity | undefined> {
	// While a new site is set up, until its styles show: closes the notice saying so.
	let settingUp: (() => void) | undefined
	try {
		let answer = await trpc.siteDesign.rebuildInput.query()
		if (answer.state === 'new') {
			if (answer.buildStamp !== pageStamp()) return undefined
			settingUp = notify({
				message: "Setting up the site's design…",
				variant: 'info',
				duration: 0,
			})
			await setUpDesign(answer.buildStamp)
			answer = await trpc.siteDesign.rebuildInput.query()
			if (answer.state === 'new') return undefined
		}
		if (answer.state === 'built') return worstOf(answer.warnings)
		if (answer.state === 'stopped') {
			showStop(answer.stop.why)
			return undefined
		}
		// A page from another release leaves it to a page of the running one: it would build with
		// its own code.
		if (answer.buildStamp !== pageStamp()) return undefined
		const save = { ...designSaveFrom(answer.buildStamp), madeFromVersion: answer.version }
		const build = await buildInPage(answer.input)
		if ('stop' in build) {
			await trpc.siteDesign.storeBuildStop.mutate({ ...save, ...build.stop })
			void reloadSiteThemes(queryClient)
			showStop(build.stop.why)
			return undefined
		}
		await trpc.siteDesign.storeStylesheet.mutate({ ...build.built, ...save })
		// The design's version rose, and a new site's first themes are on.
		void reloadSiteThemes(queryClient)
		await showStoredStylesheet()
		return worstOf(build.built.warnings)
	} catch (error) {
		// Another admin's page stored it first, or is setting the site up, or a release came out
		// meanwhile: nothing to say.
		if (error instanceof TRPCClientError && error.data?.code === 'CONFLICT') return undefined
		logProblem(error)
		notify({
			message: `${settingUp ? "Setting up the site's design didn't finish" : "The site's stylesheet couldn't be updated"}: ${errorMessage(error)}`,
			variant: 'danger',
		})
		return undefined
	} finally {
		settingUp?.()
	}
}

const worstOf = ({ list }: StoredWarnings): Severity | undefined =>
	list.some(({ severity }) => severity === 'error') ? 'error' : list[0] && 'warning'

// Why this release's build stopped: visitors keep the stylesheet stored before.
function showStop(why: string): void {
	notify({
		message: `The site's stylesheet couldn't be built for this release, so visitors keep the one before: ${why}`,
		variant: 'danger',
		duration: 0,
	})
}
