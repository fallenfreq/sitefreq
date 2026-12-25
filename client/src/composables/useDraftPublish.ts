import { endThemeDraftKey, type useThemeDraft } from '#/composables/useThemeDraft'
import { designSaveFrom, pageStamp } from '#/services/designSaves'
import { noAnswer } from '#/services/errors'
import { showPreview, showStoredStylesheet } from '#/services/pageStylesheet'
import { reloadSiteThemes, siteThemesQuery, type SiteThemes } from '#/services/siteThemes'
import { buildInPage, type StylesheetBuild } from '#/services/stylesheetBuild'
import { notify } from '#/services/toast'
import { useThemeDraftStore, type ThemeDraft } from '#/stores/themeDraftStore'
import { trpc } from '#/trpc'
import { isSameList, type EnabledList } from '@sitefreq/api/enabledList'
import { joinedRows } from '@sitefreq/api/joinedRows'
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, onBeforeUnmount, watch } from 'vue'

/** A list of themes built in this page, and its releases, as a publish sends them. */
interface DraftBuild {
	releaseIds: string[]
	made: StylesheetBuild
}

/** Draws the page with the admin's unpublished changes while its caller is shown (one caller: the
 * bar), publishes them, and ends them. */
export function useDraftPublish(draft: ReturnType<typeof useThemeDraft>) {
	const queryClient = useQueryClient()
	const store = useThemeDraftStore()
	const { siteThemes, published, madeFrom, wanted, wantedRefusal, isEnding } = draft

	// Somebody has published since the changes were made: this admin, once theirs are, or another.
	const isPublishedSince = computed(
		() => siteThemes.value !== undefined && !isSameList(published.value, madeFrom.value),
	)
	// Visitors have what's wanted: there's nothing unpublished.
	const isWantedPublished = computed(
		() => siteThemes.value !== undefined && isSameList(published.value, wanted.value),
	)
	const isOutOfDate = computed(() => isPublishedSince.value && !isWantedPublished.value)

	// A build of these themes from the design as it was read, once for each: asked again, it's the same
	// one. So what's shown is the newest change's, and what's published is the build of its own list.
	const buildQuery = (
		list: EnabledList,
		from: SiteThemes | undefined,
	): {
		queryKey: unknown[]
		queryFn: (() => Promise<DraftBuild>) | typeof skipToken
		staleTime: number
		networkMode: 'always'
	} => ({
		queryKey: ['draftBuild', list, from?.version],
		queryFn: from ? () => build(list, from) : skipToken,
		staleTime: Infinity,
		// Offline, it fails and says so, as a write does, rather than wait unseen.
		networkMode: 'always',
	})
	async function build(list: EnabledList, from: SiteThemes): Promise<DraftBuild> {
		const releaseIds = list.map(({ themeId, version }) => {
			const release = from.releases.find(
				(other) => other.themeId === themeId && other.version === version,
			)
			if (!release) throw new Error('A theme that is on is not installed')
			return release.id
		})
		// A release never changes, so its rows are read once.
		const rows = await Promise.all(
			releaseIds.map((id) =>
				queryClient.fetchQuery({
					queryKey: ['releaseRows', id],
					queryFn: () => trpc.siteDesign.releaseRows.query({ releaseIds: [id] }),
					staleTime: Infinity,
					networkMode: 'always',
				}),
			),
		)
		const made = await buildInPage({
			releaseIds,
			themeRows: joinedRows(rows),
			collapseThresholds: from.collapseThresholds,
		})
		return { releaseIds, made }
	}

	const isBuildable = computed(() => !isOutOfDate.value && wantedRefusal.value === undefined)
	const { data: shown, isError: isBuildFailed } = useQuery(
		computed(() => buildQuery(wanted.value, isBuildable.value ? siteThemes.value : undefined)),
	)
	// Until a change's build is done, the page stays as it was drawn.
	watch(
		shown,
		(build) => {
			if (build && 'built' in build.made) showPreview(build.made.built.css)
		},
		{ immediate: true },
	)
	onBeforeUnmount(() => showPreview(null))

	/** Why the changes can't be published, in words; none when they can. */
	const problem = computed(() => {
		if (isOutOfDate.value)
			return 'The themes were changed somewhere else since you started. Discard your changes to see them.'
		if (wantedRefusal.value !== undefined)
			return `These changes can't be published. ${wantedRefusal.value}`
		if (shown.value && 'stop' in shown.value.made)
			return `These changes can't be published. ${shown.value.made.stop.why}`
		return isBuildFailed.value
			? "These changes couldn't be shown. Reload the page to try again."
			: undefined
	})

	// Publishing and discarding are each one write, from the press until the changes are over. Under
	// one key, so nothing is changed or pressed meanwhile (useThemeDraft's isEnding), and as writes
	// they finish whatever page the admin goes to.

	// With somebody's publish since, the page's stylesheet is out of date: it's read afresh first, so
	// the page never goes back to the look before.
	async function endDraft({ isLookOld }: { isLookOld: boolean }) {
		try {
			if (isLookOld) await showStoredStylesheet()
		} catch (error) {
			console.error(error)
			notify({
				message: "The site's new look couldn't be loaded. Reload the page to see it.",
				variant: 'danger',
			})
		}
		store.draft = null
	}
	const discard = useMutation({ mutationKey: endThemeDraftKey, mutationFn: endDraft })

	const publish = useMutation({
		mutationKey: endThemeDraftKey,
		mutationFn: async ({ madeFrom: from, wanted: list }: ThemeDraft) => {
			// Read again first: an answer lost before may have been a publish that went through, and a
			// rebuild raises the design's version without changing which themes are on. In place of a
			// read under way, which offline waits for the connection.
			await queryClient.cancelQueries({ queryKey: siteThemesQuery.queryKey })
			const themes = await queryClient.fetchQuery({
				...siteThemesQuery,
				networkMode: 'always',
			})
			if (!isSameList(themes.enabled, list)) {
				// `problem` says why not, now they're read.
				if (!isSameList(themes.enabled, from)) return
				const { releaseIds, made } = await queryClient.fetchQuery(buildQuery(list, themes))
				const stamp = pageStamp()
				if ('stop' in made || !stamp) return
				await trpc.siteDesign.publishThemes.mutate({
					...designSaveFrom(stamp),
					...made.built,
					releaseIds,
					madeFromVersion: themes.version,
				})
				// What's stored now, so a read that fails can't say otherwise.
				queryClient.setQueryData(siteThemesQuery.queryKey, {
					...themes,
					enabled: [...list],
					version: themes.version + 1,
					warnings: made.built.warnings,
				})
			}
			notify({
				message: 'Published. Visitors see it from the next page they open.',
				variant: 'success',
			})
			await endDraft({ isLookOld: true })
		},
		// Refused, as when somebody else's save came first: the themes say what there is now.
		onError: (error) => (noAnswer(error) ? undefined : reloadSiteThemes()),
	})

	// Found to be over with nothing pressed: published by a press whose answer was lost, or by
	// somebody else.
	watch(
		() => isWantedPublished.value && !isEnding.value,
		(isOver) => isOver && discard.mutate({ isLookOld: isPublishedSince.value }),
		{ immediate: true },
	)

	return {
		problem,
		onPublish: () => publish.mutate({ madeFrom: madeFrom.value, wanted: wanted.value }),
		onDiscard: () => discard.mutate({ isLookOld: isPublishedSince.value }),
	}
}
