import { useThemeTokensStore } from '#/stores/themeTokensStore'
import { STYLESHEET_PATH } from '@sitefreq/shared/stylesheet'

// The stylesheet the page is drawn with.

/** Shows the stored stylesheet as it is now, with the token list stored with it, which the editor's
 * options come from. */
export async function showStoredStylesheet(): Promise<void> {
	await Promise.all([reloadStylesheet(), useThemeTokensStore().hydrate()])
}

// Loads the stored stylesheet afresh, past the browser's copy, and puts it in place of the page's:
// the new link is added first and the old one dropped once it has loaded, so the page is never
// unstyled.
async function reloadStylesheet(): Promise<void> {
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
