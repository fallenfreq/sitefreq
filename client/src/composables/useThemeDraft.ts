import { useSiteThemes, type SiteRelease } from '#/services/siteThemes'
import { useThemeDraftStore } from '#/stores/themeDraftStore'
import {
	isSameList,
	listChanges,
	listRefusal,
	madeMain,
	moved,
	turnedOff,
	turnedOn,
	type EnabledList,
	type EnabledTheme,
} from '@sitefreq/api/enabledList'
import { useIsMutating } from '@tanstack/vue-query'
import { computed } from 'vue'

/** The key of what ends the changes: publishing them, or discarding them. */
export const endThemeDraftKey = ['endThemeDraft']

/** A theme as the page shows it, with the admin's unpublished changes. */
export interface ShownTheme {
	/** The release that's on, or the one that would go on. */
	release: SiteRelease
	isOn: boolean
	isMain: boolean
	/** Why it can't be turned on, or off; none when it can. */
	switchRefusal: string | undefined
	canMoveUp: boolean
	canMoveDown: boolean
	canBeMain: boolean
}

/** The admin's unpublished changes to which themes are on: the themes with them, the edits, and what's
 * changed in words. What can be done is what the server would take (enabledList.ts). */
export function useThemeDraft() {
	const store = useThemeDraftStore()
	const { data: siteThemes, isPending, isLoadingError } = useSiteThemes()
	const published = computed<EnabledList>(() => siteThemes.value?.enabled ?? [])
	const releases = computed(() => siteThemes.value?.releases ?? [])
	const madeFrom = computed(() => store.draft?.madeFrom ?? published.value)
	const wanted = computed(() => store.draft?.wanted ?? published.value)

	const ending = useIsMutating({ mutationKey: endThemeDraftKey })

	// Changed back by hand, with nobody's publish since, there are no changes.
	const change = (list: EnabledList) => {
		const isAsPublished = [list, madeFrom.value].every((other) =>
			isSameList(other, published.value),
		)
		store.draft = isAsPublished ? null : { madeFrom: madeFrom.value, wanted: list }
	}
	const switched = (themeId: string) =>
		wanted.value.some((theme) => theme.themeId === themeId)
			? turnedOff(wanted.value, themeId, releases.value)
			: turnedOn(wanted.value, themeId, releases.value)
	const refusal = (list: EnabledList) => listRefusal(list, releases.value)
	const isOffered = (list: EnabledList) =>
		!isSameList(list, wanted.value) && refusal(list) === undefined

	const shown = (theme: EnabledTheme, isOn: boolean): ShownTheme[] => {
		const { themeId, version } = theme
		const release = releases.value.find(
			(other) => other.themeId === themeId && other.version === version,
		)
		if (!release) return []
		return [
			{
				release,
				isOn,
				isMain: wanted.value[0]?.themeId === themeId,
				switchRefusal: refusal(switched(themeId)),
				canMoveUp: isOffered(moved(wanted.value, themeId, -1)),
				canMoveDown: isOffered(moved(wanted.value, themeId, 1)),
				canBeMain: isOffered(madeMain(wanted.value, themeId, releases.value)),
			},
		]
	}
	const themesOn = computed(() => wanted.value.flatMap((theme) => shown(theme, true)))
	const themesOff = computed(() => {
		const off = new Set(releases.value.map(({ themeId }) => themeId))
		for (const { themeId } of wanted.value) off.delete(themeId)
		// Each at the release that would go on, which is the last in the list with it on.
		return [...off].flatMap((themeId) =>
			turnedOn(wanted.value, themeId, releases.value)
				.slice(-1)
				.flatMap((theme) => shown(theme, false)),
		)
	})

	return {
		siteThemes,
		isPending,
		isLoadingError,
		published,
		/** The published list the changes were made from. */
		madeFrom,
		wanted,
		themesOn,
		themesOff,
		/** Whether the changes are being published or discarded: none is made meanwhile. */
		isEnding: computed(() => ending.value > 0),
		/** Why the changes can't be published as they are, such as a theme deleted since. */
		wantedRefusal: computed(() =>
			siteThemes.value === undefined ? undefined : refusal(wanted.value),
		),
		/** What the changes are, in words: "Dark off, Meadow on". Empty with none, or until the themes
		 * are read. */
		changes: computed(() => {
			if (!siteThemes.value) return ''
			const said = listChanges(madeFrom.value, wanted.value, releases.value).join(', ')
			return said.charAt(0).toUpperCase() + said.slice(1)
		}),
		onSwitch: (themeId: string) => change(switched(themeId)),
		onMove: (themeId: string, by: -1 | 1) => change(moved(wanted.value, themeId, by)),
		onMakeMain: (themeId: string) => change(madeMain(wanted.value, themeId, releases.value)),
	}
}
