import type { useThemeDraft } from '#/composables/useThemeDraft'
import { logProblem } from '#/services/errors'
import { noAnswer } from '#/services/failureKinds'
import { showStoredStylesheet } from '#/services/pageStylesheet'
import { choicesOf, reloadSiteThemes, showSiteThemes } from '#/services/siteThemes'
import { buildThemes } from '#/services/themesBuild'
import { publishThemes, themesSaveKey } from '#/services/themesSaves'
import { notify } from '#/services/toast'
import { useThemeDraftStore, type ThemeDraft } from '#/stores/themeDraftStore'
import { trpc } from '#/trpc'
import { isSameChoices } from '@sitefreq/api/enabledList'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { watch } from 'vue'

/** Publishes the admin's unpublished changes, or discards them. Each is one write, from the press
 * until the changes are over, so nothing is changed or pressed meanwhile (themesSaveKey), and as
 * writes they finish whatever page the admin goes to. */
export function useDraftPublish({
	madeFrom,
	wanted,
	isPublishedSince,
	isWantedPublished,
	isSaving,
}: ReturnType<typeof useThemeDraft>) {
	const store = useThemeDraftStore()
	const queryClient = useQueryClient()

	// With somebody's publish since, the page's stylesheet is out of date: it's read afresh first, so
	// the page never goes back to the look before.
	async function endDraft({ isLookOld }: { isLookOld: boolean }) {
		try {
			if (isLookOld) await showStoredStylesheet()
		} catch (error) {
			logProblem(error, "The site's new look couldn't be loaded")
			notify({
				message: "The site's new look couldn't be loaded. Reload the page to see it.",
				variant: 'danger',
			})
		}
		store.draft = null
	}
	const discard = useMutation({ mutationKey: themesSaveKey, mutationFn: endDraft })

	// Its reads are calls of its own, not the page's queries, which offline wait for the connection: a
	// write fails at once (config/queryClient.ts).
	const publish = useMutation({
		mutationKey: themesSaveKey,
		mutationFn: async ({ madeFrom: from, wanted: choices }: ThemeDraft) => {
			// Read again first: an answer lost before may have been a publish that went through, and a
			// rebuild raises the design's version without changing the themes.
			const themes = await trpc.siteDesign.themes.query()
			showSiteThemes(queryClient, themes)
			if (!isSameChoices(choicesOf(themes), choices)) {
				// The bar says why not, now they're read.
				if (!isSameChoices(choicesOf(themes), from)) return
				const build = await buildThemes(choices, themes)
				if ('stop' in build) return
				// What's stored now, with no read that could fail and say otherwise.
				showSiteThemes(queryClient, await publishThemes(choices, themes, build.built))
			}
			notify({
				message: 'Published. Visitors see it from the next page they open.',
				variant: 'success',
			})
			await endDraft({ isLookOld: true })
		},
		// Refused, as when somebody else's save came first: the themes say what there is now.
		onError: (error) => (noAnswer(error) ? undefined : reloadSiteThemes(queryClient)),
	})

	// Found to be over with nothing pressed: published by a press whose answer was lost, or by
	// somebody else.
	watch(
		() => isWantedPublished.value && !isSaving.value,
		(isOver) => isOver && discard.mutate({ isLookOld: isPublishedSince.value }),
		{ immediate: true },
	)

	return {
		onPublish: () => publish.mutate({ madeFrom: madeFrom.value, wanted: wanted.value }),
		onDiscard: () => discard.mutate({ isLookOld: isPublishedSince.value }),
	}
}
