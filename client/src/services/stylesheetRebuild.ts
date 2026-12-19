import { errorMessage } from '#/services/errors'
import { notify } from '#/services/toast'
import { useThemeTokensStore } from '#/stores/themeTokensStore'
import { trpc } from '#/trpc'
import { STAMP_META } from '@sitefreq/shared/stamp'
import { STYLESHEET_PATH } from '@sitefreq/shared/stylesheet'
import { TRPCClientError } from '@trpc/client'

// The rebuild after an update (T-201): an admin's page asks whether the stored stylesheet was built
// by the release running now, and if not, builds it and its token list here from the design and
// sends them to be stored. The builder is a file of its own, loaded only then, so visitors never
// download it.

// This page's build (the stamp in its HTML).
const pageStamp = () =>
	document.querySelector(`meta[name="${STAMP_META}"]`)?.getAttribute('content')

/** Rebuilds the stylesheet if the release running now didn't build it. Never rejects. */
export async function rebuildStylesheetIfDue(): Promise<void> {
	try {
		const answer = await trpc.siteDesign.rebuildInput.query()
		// A page from another release leaves it to a page of the running one: it would build with
		// its own code.
		if (answer.upToDate || answer.buildStamp !== pageStamp()) return
		const { buildStylesheet } = await import('@sitefreq/api/stylesheetBuilder')
		await trpc.siteDesign.storeStylesheet.mutate({
			...buildStylesheet(answer.input),
			madeFromVersion: answer.version,
			savedFrom: crypto.randomUUID(),
			stamp: answer.buildStamp,
		})
		// The editor's options, stored with it, change with it.
		await Promise.all([showStoredStylesheet(), useThemeTokensStore().hydrate()])
	} catch (error) {
		// Another admin's page stored it first, or a release came out meanwhile: nothing to say.
		if (error instanceof TRPCClientError && error.data?.code === 'CONFLICT') return
		console.error(error)
		notify({
			message: `The site's stylesheet couldn't be updated for the new release: ${errorMessage(error)} Visitors still get the previous one.`,
			variant: 'danger',
		})
	}
}

// Loads the stored stylesheet afresh, past the browser's copy, and puts it in place of the page's:
// the new link is added first and the old one dropped once it has loaded, so the page is never
// unstyled.
async function showStoredStylesheet(): Promise<void> {
	await fetch(STYLESHEET_PATH, { cache: 'reload' })
	const old = document.querySelector<HTMLLinkElement>(
		`link[rel="stylesheet"][href="${STYLESHEET_PATH}"]`,
	)
	if (!old) return
	const fresh = document.createElement('link')
	fresh.rel = 'stylesheet'
	fresh.href = STYLESHEET_PATH
	fresh.addEventListener('load', () => old.remove(), { once: true })
	old.parentNode?.insertBefore(fresh, old.nextSibling)
}
