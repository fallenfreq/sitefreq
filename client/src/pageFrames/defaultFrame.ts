// The site's default page frame: written in each page by the server, and read again when an admin
// changes it. A tab open elsewhere keeps the one it has until it's reloaded, as it does the menu.
import { platformFrame } from '#/pageFrames/frames'
import { trpc } from '#/trpc'
import { publicPageReads, type PublicPageReadOutputs } from '@sitefreq/api/publicPageReads'
import { DEFAULT_FRAME_ID } from '@sitefreq/shared/pageDocument'
import { queryOptions, useQuery, type QueryClient } from '@tanstack/vue-query'
import superjson from 'superjson'
import { computed } from 'vue'

type DefaultFrame = PublicPageReadOutputs['defaultFrame']

const queryKey = publicPageReads.defaultFrame.queryKey()

/** Gives an app the default frame it's drawn with; null for a site with none. */
export function setDefaultFrame(queryClient: QueryClient, frame: DefaultFrame): void {
	queryClient.setQueryData<DefaultFrame>(queryKey, frame)
}

/** Takes the one the server wrote in this page; the app asks for it where it wrote none (it couldn't
 * be read, or the page is from Vite's dev server). */
export function takeDefaultFrameInPage(queryClient: QueryClient): void {
	const text = document.getElementById(DEFAULT_FRAME_ID)?.textContent
	if (text) setDefaultFrame(queryClient, superjson.parse<DefaultFrame>(text))
}

/** Reads it again, after an admin's change to it. */
export const rereadDefaultFrame = (queryClient: QueryClient) =>
	queryClient.invalidateQueries({ queryKey })

const defaultFrameRead = queryOptions({
	queryKey,
	queryFn: (): Promise<DefaultFrame> => trpc.publicPages.defaultFrame.query(),
	staleTime: Infinity,
})

/** Its content, or the platform's own where the site has none or it can't be read; undefined until it's
 * known. */
export function useDefaultFrame() {
	const { data, isLoadingError } = useQuery(defaultFrameRead)
	return computed<unknown>(() => {
		if (data.value) return data.value.content
		return data.value === null || isLoadingError.value ? platformFrame : undefined
	})
}

/** What a new page frame starts as: a copy of the default's content, or the platform's own. */
export const newFrameContent = async (queryClient: QueryClient): Promise<unknown> =>
	(await queryClient.fetchQuery(defaultFrameRead))?.content ?? platformFrame
