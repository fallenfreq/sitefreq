import type { useThemeDraft } from '#/composables/useThemeDraft'
import { showPreview } from '#/services/pageStylesheet'
import { buildThemes } from '#/services/themesBuild'
import { useQuery } from '@tanstack/vue-query'
import { computed, onBeforeUnmount, watch } from 'vue'

/** Draws the page with the admin's unpublished changes while its caller is shown (one caller: the
 * bar), and says why when they can't be. */
export function useDraftPreview({
	siteThemes,
	wanted,
	draftProblem,
}: ReturnType<typeof useThemeDraft>) {
	// Keyed by what it's built from, so the newest change is the one shown, however long each takes.
	const { data, isError } = useQuery({
		queryKey: computed(() => ['draftPreview', wanted.value, siteThemes.value?.version]),
		queryFn: () => {
			if (!siteThemes.value) throw new Error("The site's themes aren't read yet")
			return buildThemes(wanted.value, siteThemes.value)
		},
		enabled: computed(() => siteThemes.value !== undefined && draftProblem.value === undefined),
		staleTime: Infinity,
		// It's built here, mostly from what's been read, so it doesn't wait for a connection.
		networkMode: 'always',
	})
	// Until a change's build is done, the page stays as it was drawn.
	watch(
		data,
		(made) => {
			if (made && 'built' in made) showPreview(made.built.css)
		},
		{ immediate: true },
	)
	onBeforeUnmount(() => showPreview(null))

	/** Why the changes can't be drawn, in words; none when they are, or will be. */
	const previewProblem = computed(() => {
		if (data.value && 'stop' in data.value)
			return `These changes can't be published. ${data.value.stop.why}`
		return isError.value
			? "These changes couldn't be shown. Reload the page to try again."
			: undefined
	})
	return { previewProblem }
}
