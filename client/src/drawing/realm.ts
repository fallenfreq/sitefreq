// The drawing realm (T-279): a module Web Worker an admin's tab starts (redraw.ts), which draws the
// site's published pages and collections as a signed-out visitor sees them, with Vue's server
// renderer, and cuts each drawing at its frame's marks. The site's own settings come with it
// (`virtual:sitefreq/site`, its src/site.ts), and its calls send no cookie (realmCalls.ts, which the
// platform's Vite plugin builds in place of trpc.ts). Each drawing fetches its route's reads first
// (publicPageReads), then draws with every call refused: anything else it reads is an unexpected
// read. Nothing in it is the admin's tab's.
import { HOME_SLUG } from '#/composables/usePage'
import { joinPageComponents } from '#/config/editor/pageComponents'
import type { InvalidContent } from '#/editor/pageRenderer/index'
import { setDefaultFrame } from '#/pageFrames/defaultFrame'
import { problemSeen, type ProblemSeen } from '#/problemReports/sendReport'
import { pageLink } from '#/router/pageLinks'
import { isBrowserBug } from '#/services/failureKinds'
import { createSiteApp } from '#/siteApp'
import { readSiteData } from '#/siteData/siteData'
import { usePageThemesStore } from '#/stores/pageThemesStore'
import { collectionFingerprint } from '@sitefreq/api/collectionFingerprint'
import { cutDrawing, MAX_DRAWING_BYTES } from '@sitefreq/api/drawingCut'
import { publicPageReads, type PublicPageReadOutputs } from '@sitefreq/api/publicPageReads'
import { QueryClient } from '@tanstack/vue-query'
import { createHead } from '@unhead/vue/server'
import { parseHTML } from 'linkedom'
import { site } from 'virtual:sitefreq/site'
import { createSSRApp } from 'vue'
import { createMemoryHistory, type RouteLocationRaw } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import type { DrawingAnswer, DrawingAsked } from './messages'
import { readPublishedPage, refuseCalls, trpc } from './realmCalls'

// What every page is drawn with.
type DrawnWith = Omit<DrawingAsked, 'job'>
type Outcome = Extract<DrawingAnswer, { kind: 'page' }>['store']['outcome']
type Nothing = Extract<DrawingAnswer, { kind: 'nothing' }>

const nothing = (why: string, problem: ProblemSeen | null = null): Nothing => ({
	kind: 'nothing',
	why,
	problem,
})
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
// cuts the drawing at the frame's marks. A drawing that broke, read what its address doesn't read
// first, holds content its blocks don't take (the editor can't open it either) or has its page's
// marks other than once needs the site's code put right: the admin is told, and can't by editing, so
// it's reported too. A page too large the admin can shorten, so it isn't.
async function drawAt(
	to: RouteLocationRaw,
	queryClient: QueryClient,
	{ themes, siteData, defaultFrame }: DrawnWith,
): Promise<{
	outcome: Outcome
	settingsRefused: readonly string[]
	problem: ProblemSeen | null
}> {
	const settingsRefused = new Set<string>()
	const came = (outcome: Outcome, problem: ProblemSeen | null = null) => ({
		outcome,
		settingsRefused: [...settingsRefused],
		problem,
	})
	let refusedContent: InvalidContent | undefined
	const { app, router, pinia } = createSiteApp(site, {
		createApp: createSSRApp,
		history: createMemoryHistory(),
		// A plain XML document, as the browser's page builds a page's content in one too.
		contentDocument: new (parseHTML('').DOMParser)().parseFromString('<root/>', 'text/xml'),
		queryClient,
		// Pages write their heads, which a drawing doesn't hold: the server writes them for each answer,
		// so any address does.
		head: createHead(),
		siteOrigin: location.origin,
		siteData: readSiteData(siteData),
		onContentRefused: (refusal) => void (refusedContent ??= refusal),
		onSettingsRefused: (tag, message) => void settingsRefused.add(`<${tag}>: ${message}`),
	})
	setDefaultFrame(queryClient, defaultFrame)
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
	if (asked.length > 0) {
		const why = `Drawing it reads ${[...new Set(asked)].join(', ')}, which its address doesn't read first`
		return came(
			{ kind: 'refusal', reason: 'unexpected-read', why },
			{ message: why, stack: '' },
		)
	}
	if (broke !== undefined)
		return came(
			{
				kind: 'refusal',
				reason: 'cannot-draw',
				why: `Drawing it broke: ${named(said(broke))}`,
			},
			problemSeen(broke),
		)
	if (refusedContent) {
		const why = contentRefusal(refusedContent)
		return came({ kind: 'refusal', reason: 'cannot-draw', why }, { message: why, stack: '' })
	}
	const cut = cutDrawing(html)
	if (!cut) {
		const why = "The site's frame doesn't mark where its page goes exactly once"
		return came({ kind: 'refusal', reason: 'cannot-draw', why }, { message: why, stack: '' })
	}
	const bytes = Math.max(
		...[cut.frame, cut.part].map((text) => new TextEncoder().encode(text).length),
	)
	if (bytes > MAX_DRAWING_BYTES)
		return came({
			kind: 'refusal',
			reason: 'too-large',
			why: `It's ${bytes.toLocaleString('en-GB')} bytes drawn, over the ${MAX_DRAWING_BYTES.toLocaleString('en-GB')} a drawing may be`,
		})
	return came({ kind: 'drawing', ...cut })
}

// What a drawing says of the page frame it's in: none for the platform's own.
const versionOf = (frame: DrawingAsked['defaultFrame']) =>
	frame && { pageId: frame.pageId, version: frame.version }

// Each route's reads, fetched first, then its drawing, with what it was drawn from.
async function draw({ job, ...drawnWith }: DrawingAsked): Promise<DrawingAnswer> {
	const queryClient = drawingQueryClient()
	const { slug } = job
	try {
		if (job.kind === 'page') {
			const page = await queryClient.fetchQuery({
				queryKey: publicPageReads.page.queryKey({ slug }),
				queryFn: () => readPublishedPage(slug),
			})
			if (page?.pageId !== job.pageId) return nothing(`The page ${slug} isn't published now`)
			const { outcome, settingsRefused, problem } = await drawAt(
				slug === HOME_SLUG ? { name: 'home' } : pageLink(slug),
				queryClient,
				drawnWith,
			)
			const { pageId, version, name, imageUrl } = page
			// A page that's a frame is in none.
			const frame = page.isFrame ? null : versionOf(page.frame ?? drawnWith.defaultFrame)
			return {
				kind: 'page',
				name,
				settingsRefused,
				store: { pageId, page: { version, slug, name, imageUrl }, frame, outcome },
				problem,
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
		const { outcome, settingsRefused, problem } = await drawAt(
			{ name: 'collection', params: { collectionSlug: slug } },
			queryClient,
			drawnWith,
		)
		return {
			kind: 'collection',
			name: collection.name,
			settingsRefused,
			store: {
				tagId: collection.tagId,
				fingerprint,
				frame: versionOf(drawnWith.defaultFrame),
				outcome,
			},
			problem,
		}
	} catch (error) {
		// Mostly a read that failed: no answer, or the server's own bug, in its log already.
		return nothing(
			`${slug} couldn't be drawn: ${said(error)}`,
			isBrowserBug(error) ? problemSeen(error) : null,
		)
	}
}

addEventListener('message', async ({ data }: MessageEvent<DrawingAsked>) => {
	postMessage(await draw(data))
})
