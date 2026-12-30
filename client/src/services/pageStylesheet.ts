import { NoAnswerError } from '#/services/publishedPageRead'
import { usePageThemesStore } from '#/stores/pageThemesStore'
import { useThemeTokensStore } from '#/stores/themeTokensStore'
import { DARK_THEME_CLASS } from '@sitefreq/shared/darkMode'
import {
	DARK_THEME_PROPERTY,
	LIGHT_THEME_PROPERTY,
	STYLESHEET_PATH,
	THEMES_ON_PROPERTY,
} from '@sitefreq/shared/stylesheet'

// The stylesheet the page is drawn with: the stored one or, in its place, one an admin's page built
// from unpublished changes. All that changes it is here, so neither replaces the other by accident.

// Drawn with instead of the stored one while there is one. The stored one stays in the page, for no
// screen, so it's back at once.
let preview: HTMLStyleElement | null = null
// The one in use: a fresh one loads after it in the page, and is this once it has taken over.
const storedLink = () =>
	document.querySelector<HTMLLinkElement>(`link[rel="stylesheet"][href="${STYLESHEET_PATH}"]`)
// Through its loaded sheet, never the link's own `media`: Safari downloads the file again when that
// changes, and leaves the page unstyled meanwhile.
function applyStored(): void {
	const sheet = storedLink()?.sheet
	if (sheet) sheet.media.mediaText = preview ? 'not all' : 'all'
}

const watchers = new Set<(sheet: CSSStyleSheet) => void>()

/** Calls `watcher` with the stylesheet the page is drawn with, now and each time that changes.
 * Returns a function that stops it. */
export function watchPageStylesheet(watcher: (sheet: CSSStyleSheet) => void): () => void {
	watchers.add(watcher)
	tell(watcher)
	return () => watchers.delete(watcher)
}

// There's no sheet where the stored one didn't load.
function tell(watcher: (sheet: CSSStyleSheet) => void): void {
	const sheet = (preview ?? storedLink())?.sheet
	if (sheet) watcher(sheet)
}

function changed(): void {
	readPageThemes()
	for (const watcher of watchers) tell(watcher)
}

/** Draws the page with this CSS instead of the stored stylesheet, until given `null`. */
export function showPreview(css: string | null): void {
	if (css === null) {
		preview?.remove()
		preview = null
	} else {
		if (!preview) {
			preview = document.createElement('style')
			// In the stored one's place, as cascade layers take their order from what comes first.
			const stored = storedLink()
			if (stored) stored.insertAdjacentElement('afterend', preview)
			else document.head.insertAdjacentElement('afterbegin', preview)
		}
		preview.textContent = css
	}
	applyStored()
	changed()
}

/** Tells pageThemesStore which themes the page is drawn with, as its stylesheet says: as the app
 * starts, and here each time that changes. */
export function readPageThemes(): void {
	const style = getComputedStyle(document.documentElement)
	const said = (property: string) => style.getPropertyValue(property).trim() || undefined
	const on = said(THEMES_ON_PROPERTY)?.split(' ')
	const light = said(LIGHT_THEME_PROPERTY)
	const dark = said(DARK_THEME_PROPERTY)
	usePageThemesStore().drawn = on && {
		on,
		light,
		// One from before it said the two: Sitefreq's Dark, where it's on.
		dark: light === undefined ? on.find((name) => name === DARK_THEME_CLASS) : dark,
		isPreview: preview !== null,
	}
}

// The page waits for it once a publish is stored, so not for long.
const ANSWER_WITHIN = 10_000

// One after another, so the last asked for is the one that stays.
let lastReload: Promise<unknown> = Promise.resolve()

/** Loads the stored stylesheet as it is now, with the token list stored with it, which the editor's
 * options come from. The page is drawn with it at once, or once no preview is shown. */
export function showStoredStylesheet(): Promise<void> {
	const reload = lastReload.then(async () => {
		await Promise.all([reloadStylesheet(), useThemeTokensStore().hydrate()])
	})
	lastReload = reload.catch(() => undefined)
	return reload
}

// Past the browser's copy, then in place of the page's: the new link loads for no screen, and takes
// over from the old one in one go, so the page is never unstyled. A drop, the time limit or a failed
// answer is no answer (services/failureKinds.ts), as a call's is: the network, not a bug.
async function reloadStylesheet(): Promise<void> {
	try {
		const answer = await fetch(STYLESHEET_PATH, {
			cache: 'reload',
			signal: AbortSignal.timeout(ANSWER_WITHIN),
		})
		if (!answer.ok) throw new Error(`It answered ${answer.status}`)
		// To its end, or the request can stay open, and the copy the link reads unfinished.
		await answer.arrayBuffer()
	} catch (cause) {
		throw new NoAnswerError("The site's stylesheet couldn't be read", { cause })
	}
	const old = storedLink()
	if (!old) return
	const fresh = document.createElement('link')
	fresh.rel = 'stylesheet'
	fresh.href = STYLESHEET_PATH
	fresh.media = 'not all'
	const loaded = new Promise<void>((resolve, reject) => {
		fresh.addEventListener('load', () => resolve(), { once: true })
		const failed = () => {
			fresh.remove()
			reject(new NoAnswerError("The site's stylesheet didn't load"))
		}
		fresh.addEventListener('error', failed, { once: true })
	})
	old.insertAdjacentElement('afterend', fresh)
	await loaded
	old.remove()
	applyStored()
	changed()
}
