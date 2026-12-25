import { knownReleases } from '#/services/knownReleases'
import { useSiteThemes } from '#/services/siteThemes'
import { themesSaveKey } from '#/services/themesSaves'
import { useThemeDraftStore } from '#/stores/themeDraftStore'
import { isSameList, listChanges, listRefusal, type EnabledList } from '@sitefreq/api/enabledList'
import { useIsMutating } from '@tanstack/vue-query'
import { computed } from 'vue'

/** The admin's unpublished changes to which themes are on, beside what's published. */
export function useThemeDraft() {
	const store = useThemeDraftStore()
	const { data: siteThemes, isPending, isLoadingError } = useSiteThemes()
	const published = computed<EnabledList>(() => siteThemes.value?.enabled ?? [])
	const releases = computed(() => (siteThemes.value ? knownReleases(siteThemes.value) : []))
	const madeFrom = computed(() => store.draft?.madeFrom ?? published.value)
	const wanted = computed(() => store.draft?.wanted ?? published.value)

	// Somebody has published since the changes were made: this admin, once theirs are, or another.
	const isPublishedSince = computed(
		() => siteThemes.value !== undefined && !isSameList(published.value, madeFrom.value),
	)
	// Visitors have what's wanted: there's nothing unpublished.
	const isWantedPublished = computed(
		() => siteThemes.value !== undefined && isSameList(published.value, wanted.value),
	)
	const saving = useIsMutating({ mutationKey: themesSaveKey })

	return {
		siteThemes,
		isPending,
		isLoadingError,
		published,
		/** The published list the changes were made from. */
		madeFrom,
		wanted,
		releases,
		isPublishedSince,
		isWantedPublished,
		/** Whether something is being published, discarded or deleted: nothing is changed meanwhile. */
		isSaving: computed(() => saving.value > 0),
		/** Why the changes can't be published, in words, whatever they'd look like; none when they
		 * can: the themes were changed since, or one of these was deleted. */
		draftProblem: computed(() => {
			if (siteThemes.value === undefined || isWantedPublished.value) return undefined
			if (isPublishedSince.value)
				return 'The themes were changed somewhere else since you started. Discard your changes to see them.'
			const why = listRefusal(wanted.value, releases.value)
			return why === undefined ? undefined : `These changes can't be published. ${why}`
		}),
		/** What the changes are, in words: "Dark off, Meadow on". Empty with none, or until the themes
		 * are read. */
		changes: computed(() => {
			if (!siteThemes.value) return ''
			const said = listChanges(madeFrom.value, wanted.value, releases.value).join(', ')
			return said.charAt(0).toUpperCase() + said.slice(1)
		}),
		/** Makes this the wanted list. Changed back by hand, with nobody's publish since, there are no
		 * changes. */
		change(list: EnabledList) {
			const isAsPublished = [list, madeFrom.value].every((other) =>
				isSameList(other, published.value),
			)
			store.draft = isAsPublished ? null : { madeFrom: madeFrom.value, wanted: list }
		},
	}
}
