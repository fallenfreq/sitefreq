import { knownReleases } from '#/services/knownReleases'
import { choicesOf, useSiteThemes } from '#/services/siteThemes'
import { themesSaveKey } from '#/services/themesSaves'
import { useThemeDraftStore } from '#/stores/themeDraftStore'
import {
	isSameChoices,
	listRefusal,
	modesThatHold,
	themeChanges,
	type EnabledList,
	type ModeThemes,
	type ThemeChoices,
} from '@sitefreq/api/enabledList'
import { useIsMutating } from '@tanstack/vue-query'
import { computed } from 'vue'

/** The admin's unpublished changes to the site's themes, beside what's published. */
export function useThemeDraft() {
	const store = useThemeDraftStore()
	const { data: siteThemes, isPending, isLoadingError } = useSiteThemes()
	const published = computed<ThemeChoices>(() =>
		siteThemes.value ? choicesOf(siteThemes.value) : { list: [], modes: {} },
	)
	const releases = computed(() => (siteThemes.value ? knownReleases(siteThemes.value) : []))
	const madeFrom = computed(() => store.draft?.madeFrom ?? published.value)
	// As picked, then with what holds of the light and the dark theme, as everything but another change
	// to them reads it.
	const picked = computed(() => store.draft?.wanted ?? published.value)
	const held = ({ list, modes }: ThemeChoices): ThemeChoices => ({
		list,
		modes: modesThatHold({ list, modes }, releases.value),
	})
	const wanted = computed(() => held(picked.value))
	// Changed back by hand, with nobody's publish since, there are no changes.
	const want = (choices: ThemeChoices) => {
		const isAsPublished = [held(choices), madeFrom.value].every((other) =>
			isSameChoices(other, published.value),
		)
		store.draft = isAsPublished ? null : { madeFrom: madeFrom.value, wanted: choices }
	}

	// Somebody has published since the changes were made: this admin, once theirs are, or another.
	const isPublishedSince = computed(
		() => siteThemes.value !== undefined && !isSameChoices(published.value, madeFrom.value),
	)
	// Visitors have what's wanted: there's nothing unpublished.
	const isWantedPublished = computed(
		() => siteThemes.value !== undefined && isSameChoices(published.value, wanted.value),
	)
	const saving = useIsMutating({ mutationKey: themesSaveKey })

	return {
		siteThemes,
		isPending,
		isLoadingError,
		published,
		/** What was published when the changes were made. */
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
			const why = listRefusal(wanted.value.list, releases.value)
			return why === undefined ? undefined : `These changes can't be published. ${why}`
		}),
		/** What the changes are, in words: "Dark off, Meadow on". Empty with none, or until the themes
		 * are read. */
		changes: computed(() => {
			if (!siteThemes.value) return ''
			const said = themeChanges(madeFrom.value, wanted.value, releases.value).join(', ')
			return said.charAt(0).toUpperCase() + said.slice(1)
		}),
		/** Makes this the wanted list. */
		change: (list: EnabledList) => want({ list, modes: picked.value.modes }),
		/** Picks the light theme, the dark one, or both. */
		pick: (modes: ModeThemes) =>
			want({ list: picked.value.list, modes: { ...picked.value.modes, ...modes } }),
	}
}
