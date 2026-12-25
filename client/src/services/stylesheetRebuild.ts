import { designSaveFrom, pageStamp } from '#/services/designSaves'
import { setUpDesign } from '#/services/designSetup'
import { errorMessage } from '#/services/errors'
import { showStoredStylesheet } from '#/services/pageStylesheet'
import { reloadSiteThemes } from '#/services/siteThemes'
import { buildInPage } from '#/services/stylesheetBuild'
import { notify } from '#/services/toast'
import { trpc } from '#/trpc'
import { buildWarningMessage } from '@sitefreq/api/buildWarningMessage'
import type { StoredWarnings } from '@sitefreq/api/buildWarnings'
import { TRPCClientError } from '@trpc/client'

// The rebuild after an update (T-201): an admin's page asks whether the stored stylesheet was built
// by the release running now, and if not, builds it and its token list here from the design and
// sends them to be stored, with what the build warned about. A build that stops is stored as
// stopped, so pages don't build again until the design or the release changes; the stored
// stylesheet stays. Every admin page says what the stored stylesheet's build warned about, or why
// this release's build stopped (T-206).

/** Rebuilds the stylesheet if the release running now didn't build it, once the design is set up if
 * the site is new. Never rejects. */
export async function rebuildStylesheetIfDue(): Promise<void> {
	// While a new site is set up, until its styles show: closes the notice saying so.
	let settingUp: (() => void) | undefined
	try {
		let answer = await trpc.siteDesign.rebuildInput.query()
		if (answer.state === 'new') {
			if (answer.buildStamp !== pageStamp()) return
			settingUp = notify({
				message: "Setting up the site's design…",
				variant: 'info',
				duration: 0,
			})
			await setUpDesign(answer.buildStamp)
			answer = await trpc.siteDesign.rebuildInput.query()
			if (answer.state === 'new') return
		}
		if (answer.state === 'built') {
			showWarnings(answer.warnings)
			return
		}
		if (answer.state === 'stopped') {
			showStop(answer.stop.why)
			return
		}
		// A page from another release leaves it to a page of the running one: it would build with
		// its own code.
		if (answer.buildStamp !== pageStamp()) return
		const save = { ...designSaveFrom(answer.buildStamp), madeFromVersion: answer.version }
		const build = await buildInPage(answer.input)
		if ('stop' in build) {
			await trpc.siteDesign.storeBuildStop.mutate({ ...save, ...build.stop })
			void reloadSiteThemes()
			showStop(build.stop.why)
			return
		}
		await trpc.siteDesign.storeStylesheet.mutate({ ...build.built, ...save })
		// The design's version rose, and a new site's first themes are on.
		void reloadSiteThemes()
		await showStoredStylesheet()
		showWarnings(build.built.warnings)
	} catch (error) {
		// Another admin's page stored it first, or is setting the site up, or a release came out
		// meanwhile: nothing to say.
		if (error instanceof TRPCClientError && error.data?.code === 'CONFLICT') return
		console.error(error)
		notify({
			message: `${settingUp ? "Setting up the site's design didn't finish" : "The site's stylesheet couldn't be updated"}: ${errorMessage(error)}`,
			variant: 'danger',
		})
	} finally {
		settingUp?.()
	}
}

// What the stored stylesheet's build warned about, until the design changes: how many, and the
// first. The full list is the admin screens' (T-162).
function showWarnings({ list, more: notStored }: StoredWarnings): void {
	const [first] = list
	if (!first) return
	const more = list.length - 1 + notStored
	notify({
		message: `The site's themes have warnings. ${buildWarningMessage(first)}${more > 0 ? ` (and ${more} more ${more === 1 ? 'warning' : 'warnings'})` : ''}`,
		variant: 'warning',
		duration: 0,
	})
}

// Why this release's build stopped: visitors keep the stylesheet stored before.
function showStop(why: string): void {
	notify({
		message: `The site's stylesheet couldn't be built for this release, so visitors keep the one before: ${why}`,
		variant: 'danger',
		duration: 0,
	})
}
