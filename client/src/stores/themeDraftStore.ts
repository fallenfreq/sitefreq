import type { EnabledTheme, ThemeChoices } from '@sitefreq/api/enabledList'
import { defineStore } from 'pinia'
import { shallowRef, watch } from 'vue'

/** An admin's unpublished changes to the site's themes. */
export interface ThemeDraft {
	/** What was published when they were made. */
	madeFrom: ThemeChoices
	/** What they come to, with the light and the dark theme as the admin picked them, whether or not each
	 * still can be (modesThatHold), so a theme turned off and on again among other changes is what it
	 * was. */
	wanted: ThemeChoices
}

// The changes themselves and nothing worked out from them (useThemeDraft does that): the app's frame
// asks on every page whether there are any, so visitors download this. Kept for the tab, as
// reloading is a natural way to check a look.
export const useThemeDraftStore = defineStore('themeDraft', () => {
	const draft = shallowRef(keptDraft())
	watch(draft, keep)
	return { draft }
})

const KEPT_AS = 'themeDraft'

// A browser set to block site data throws on any use of its storage. The changes then last until the
// page is reloaded.
function keep(draft: ThemeDraft | null): void {
	try {
		if (draft) sessionStorage.setItem(KEPT_AS, JSON.stringify(draft))
		else sessionStorage.removeItem(KEPT_AS)
	} catch {
		// Not kept.
	}
}
function keptDraft(): ThemeDraft | null {
	try {
		const draft: unknown = JSON.parse(sessionStorage.getItem(KEPT_AS) ?? 'null')
		return isDraft(draft) ? draft : null
	} catch {
		return null
	}
}

// Another version of the app may have kept it.
const isDraft = (value: unknown): value is ThemeDraft =>
	typeof value === 'object'
	&& value !== null
	&& 'madeFrom' in value
	&& 'wanted' in value
	&& isChoices(value.madeFrom)
	&& isChoices(value.wanted)
const isChoices = (value: unknown): value is ThemeChoices =>
	typeof value === 'object'
	&& value !== null
	&& 'list' in value
	&& isList(value.list)
	&& 'modes' in value
	&& typeof value.modes === 'object'
	&& value.modes !== null
	&& Object.values(value.modes).every((themeId) => typeof themeId === 'string')
const isList = (value: unknown): value is EnabledTheme[] =>
	Array.isArray(value)
	&& value.every(
		(theme: unknown) =>
			typeof theme === 'object'
			&& theme !== null
			&& 'themeId' in theme
			&& typeof theme.themeId === 'string'
			&& 'version' in theme
			&& typeof theme.version === 'string',
	)
