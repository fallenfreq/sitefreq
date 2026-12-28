// The drawing realm (T-279): a module Web Worker an admin's tab starts (redraw.ts), which draws the
// site's published pages and collections as a signed-out visitor sees them, with Vue's server
// renderer, and cuts each drawing at its frame's marks. The site's own settings come with it
// (`virtual:sitefreq/site`, its src/site.ts), and its calls send no cookie (realmCalls.ts, which the
// platform's Vite plugin builds in place of trpc.ts). Each drawing fetches its route's reads first
// (publicPageReads), then draws with every call refused: anything else it reads is an unexpected
// read. Nothing in it is the admin's tab's.
import { joinPageComponents } from '#/config/editor/pageComponents'
import type { InvalidContent } from '#/editor/pageRenderer/index'
import { HOME_SLUG } from '#/composables/usePage'
import { createSiteApp } from '#/siteApp'
import { usePageThemesStore } from '#/stores/pageThemesStore'
import * as appCalls from '#/trpc'
import { collectionFingerprint } from '@sitefreq/api/collectionFingerprint'
import { cutDrawing, MAX_DRAWING_BYTES } from '@sitefreq/api/drawingCut'
import { publicPageReads, type PublicPageReadOutputs } from '@sitefreq/api/publicPageReads'
import { QueryClient } from '@tanstack/vue-query'
import { parseHTML } from 'linkedom'
import { site } from 'virtual:sitefreq/site'
import { createSSRApp } from 'vue'
import { createMemoryHistory, type RouteLocationRaw } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import type { DrawingAnswer, DrawingAsked, DrawingJob, DrawnThemes, RealmReady } from './messages'
import { refuseCalls, trpc } from './realmCalls'

type Outcome = Extract<DrawingAnswer, { kind: 'page' }>['store']['outcome']
type Nothing = Extract<DrawingAnswer, { kind: 'nothing' }>

const nothing = (why: string): Nothing => ({ kind: 'nothing', why })
const said = (error: unknown) => (error instanceof Error ? error.message : String(error))

// A component's ID in what ProseMirror says, as its tag, which the admin knows it by.
const components = joinPageComponents(site.components)
const named = (text: string) =>
	components.reduce((words, { uuid, alias }) => words.replaceAll(uuid, `<${alias}>`), text)
const contentRefusal = (refusal: InvalidContent) =>
	named(refusal.cause ? `${refusal.message}: ${said(refusal.cause)}` : refusal.message)

// A query client for one drawing: no notices and no retries, and what's fetched stays fresh, so
// drawing never reads again.
const drawingQueryClient = () =>
	new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })

// Draws the app at an address, with the data its route's reads fetched into the query client, and
// cuts the drawing at the frame's marks.
async function drawAt(
	to: RouteLocationRaw,
	queryClient: QueryClient,
	themes: DrawnThemes,
): Promise<Outcome> {
	let refusedContent: InvalidContent | undefined
	const { app, router, pinia } = createSiteApp(site, {
		createApp: createSSRApp,
		history: createMemoryHistory(),
		// A plain XML document, as the browser's page builds a page's content in one too.
		contentDocument: new (parseHTML('').DOMParser)().parseFromString('<root/>', 'text/xml'),
		queryClient,
		onContentRefused: (refusal) => void (refusedContent ??= refusal),
	})
	const { on, light, dark } = themes
	usePageThemesStore(pinia).drawn = { on, light, dark, isPreview: false }
	// Vue logs an error and draws on: here it fails the drawing.
	let broke: unknown
	app.config.errorHandler = (error) => void (broke ??= error)
	const refused = refuseCalls()
	let html = ''
	let asked: string[]
	try {
		await router.push(to)
		html = await renderToString(app)
		// A call started while drawing reaches the link a moment later.
		await new Promise((settled) => setTimeout(settled))
	} catch (error) {
		broke ??= error
	} finally {
		asked = refused()
		queryClient.clear()
	}
	if (asked.length > 0)
		return {
			kind: 'refusal',
			reason: 'unexpected-read',
			why: `Drawing it reads ${[...new Set(asked)].join(', ')}, which its address doesn't read first`,
		}
	if (broke !== undefined)
		return { kind: 'refusal', reason: 'content', why: `Drawing it broke: ${named(said(broke))}` }
	if (refusedContent)
		return { kind: 'refusal', reason: 'content', why: contentRefusal(refusedContent) }
	const cut = cutDrawing(html)
	if (!cut)
		return {
			kind: 'refusal',
			reason: 'content',
			why: "The site's frame doesn't mark where its page goes exactly once",
		}
	const bytes = Math.max(
		...[cut.frame, cut.part].map((text) => new TextEncoder().encode(text).length),
	)
	if (bytes > MAX_DRAWING_BYTES)
		return {
			kind: 'refusal',
			reason: 'size',
			why: `It's ${bytes.toLocaleString('en-GB')} bytes drawn, over the ${MAX_DRAWING_BYTES.toLocaleString('en-GB')} a drawing may be`,
		}
	return { kind: 'drawing', ...cut }
}

// Each route's reads, fetched first, then its drawing, with what it was drawn from.
async function draw(job: DrawingJob, themes: DrawnThemes): Promise<DrawingAnswer> {
	const queryClient = drawingQueryClient()
	const { slug } = job
	try {
		if (job.kind === 'page') {
			const page = await queryClient.fetchQuery({
				queryKey: publicPageReads.page.queryKey({ slug }),
				queryFn: (): Promise<PublicPageReadOutputs['page']> =>
					trpc.publicPages.getBySlug.query({ slug }),
			})
			if (page?.pageId !== job.pageId) return nothing(`The page ${slug} isn't published now`)
			const outcome = await drawAt(
				slug === HOME_SLUG ? { name: 'home' } : { name: 'page-preview', params: { slug } },
				queryClient,
				themes,
			)
			const { pageId, version, name, imageUrl } = page
			return {
				kind: 'page',
				name,
				store: { pageId, page: { version, slug, name, imageUrl }, outcome },
			}
		}
		const [collection, collectionPages] = await Promise.all([
			queryClient.fetchQuery({
				queryKey: publicPageReads.collection.queryKey({ slug }),
				queryFn: (): Promise<PublicPageReadOutputs['collection']> =>
					trpc.publicTags.getBySlug.query({ slug }),
			}),
			queryClient.fetchQuery({
				queryKey: publicPageReads.collectionPages.queryKey({ collectionSlug: slug }),
				queryFn: (): Promise<PublicPageReadOutputs['collectionPages']> =>
					trpc.publicPages.listByCollection.query({ collectionSlug: slug }),
			}),
		])
		if (collection?.tagId !== job.tagId || !collection.published)
			return nothing(`The collection ${slug} isn't published now`)
		const fingerprint = await collectionFingerprint({ collection, collectionPages })
		const outcome = await drawAt(
			{ name: 'collection', params: { collectionSlug: slug } },
			queryClient,
			themes,
		)
		return {
			kind: 'collection',
			name: collection.name,
			store: { tagId: collection.tagId, fingerprint, outcome },
		}
	} catch (error) {
		return nothing(`${slug} couldn't be drawn: ${said(error)}`)
	}
}

// Vite's dev server serves the realm with the page's plugins and resolution, not the realm's own
// (build/sitefreq.ts), so the app's calls in it are its own copy of trpc.ts, which reads with the
// admin's cookie: it draws only where it's built with its own calls.
const ready: RealmReady =
	appCalls.trpc === trpc
		? { kind: 'ready' }
		: { kind: 'cant-draw', why: 'Pages are drawn ahead of time only in a build of the site' }

addEventListener('message', async ({ data }: MessageEvent<DrawingAsked>) => {
	postMessage(ready.kind === 'ready' ? await draw(data.job, data.themes) : nothing(ready.why))
})
postMessage(ready)
