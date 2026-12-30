// Pages and collections drawn ahead of time in an admin's browser (T-279): what has no outcome for
// what it'd be drawn from now, and storing one, from the admin's tab. A drawing is a frame and a part
// (drawingCut.ts), each sent as a string, as a stylesheet is.
import { createSelectSchema } from 'drizzle-orm/zod'
import { z } from 'zod'
import { drawingStorage } from '../../config/envs.js'
import { adminProcedure, type Context, router, sameReleaseProcedure } from '../../config/trpc.js'
import { MAX_DRAWING_BYTES } from '../../domain/drawingCut.js'
import {
	type DrawingKeeping,
	type DrawingRefusal,
	listNotCurrent,
	type ReadCollection,
	storeCollectionOutcome,
	type StoredOutcome,
	storePageOutcome,
} from '../../domain/drawings.js'
import { publishedThemes } from '../../domain/publishedThemes.js'
import { collectionDrawings, pageDrawingRefusals, pageDrawings } from '../../schemas/drawing.js'
import { sitePages } from '../../schemas/page.js'
import { drawingKeeping } from '../drawingKeeping.js'
import { createPublicPageCaller } from '../publicPageCalls.js'

// What the server's own check refuses (domain/drawings.ts) never comes of what an admin writes: the
// code that drew it needs fixing, so it's logged, as a bug met drawing in the browser is reported
// (docs/errors.md, "Reports of browser problems").
const REFUSED_BY_THE_CHECK: ReadonlySet<DrawingRefusal> = new Set([
	'metadata-content',
	'open-at-end',
])

function logged(stored: StoredOutcome, drawn: string): StoredOutcome {
	if (stored.kind === 'refusal' && REFUSED_BY_THE_CHECK.has(stored.reason))
		console.error(`${drawn} couldn't be drawn for visitors:`, stored.why)
	return stored
}

// A collection's route's reads, made through the server's own caller, as a visitor's page makes them
// (publicPageReads.ts).
const collectionReads =
	(ctx: Context): ReadCollection =>
	async (slug) => {
		const calls = createPublicPageCaller(ctx)
		const [collection, collectionPages] = await Promise.all([
			calls.publicTags.getBySlug({ slug }),
			calls.publicPages.listByCollection({ collectionSlug: slug }),
		])
		return { collection, collectionPages }
	}

// The site's drawing storage, which a drawing is stored in: listNotCurrent gives nothing to draw
// without it, so a store without it is a fault.
function keeping(ctx: Context): DrawingKeeping {
	const kept = drawingKeeping(ctx)
	if (!kept) throw new Error('The site has no drawing storage (DRAWINGS)')
	return kept
}

// Its size in bytes, which is what's limited.
const drawn = z
	.string()
	.refine((html) => new TextEncoder().encode(html).length <= MAX_DRAWING_BYTES, {
		error: `At most ${MAX_DRAWING_BYTES.toLocaleString('en-GB')} bytes`,
	})
const refusalRow = createSelectSchema(pageDrawingRefusals)
const outcome = z.discriminatedUnion('kind', [
	z.object({ kind: z.literal('drawing'), frame: drawn, part: drawn }),
	z.object({
		kind: z.literal('refusal'),
		reason: refusalRow.shape.reason,
		why: refusalRow.shape.why.min(1).max(2000),
	}),
])
const drawnWith = {
	publishedThemes,
	siteDataFingerprint: createSelectSchema(pageDrawings).shape.siteDataFingerprint,
	// The page frame it was drawn in, or none.
	frame: createSelectSchema(sitePages).pick({ pageId: true, version: true }).nullable(),
	outcome,
}

export const drawingsRouter = router({
	// What an admin's page draws: what has no outcome for what it'd be drawn from now, the release
	// running here, and the themes on.
	notCurrent: adminProcedure.query(async ({ ctx }) =>
		listNotCurrent(
			ctx.db,
			await ctx.buildStamp(),
			collectionReads(ctx),
			drawingStorage(ctx.env),
		),
	),

	// A page's outcome, with what the page was when it was read. Refused if it, or the themes on,
	// changed since.
	storePage: sameReleaseProcedure
		.input(
			z.object({
				pageId: createSelectSchema(pageDrawings).shape.pageId,
				page: createSelectSchema(pageDrawings).pick({
					version: true,
					slug: true,
					name: true,
					imageUrl: true,
				}),
				...drawnWith,
			}),
		)
		.mutation(async ({ ctx, input }) =>
			logged(
				await storePageOutcome(
					ctx.db,
					keeping(ctx),
					{ ...input, releaseStamp: input.stamp },
					ctx.bodyContentFault,
				),
				`The page ${input.page.slug}`,
			),
		),

	// A collection's outcome, with its reads' fingerprint. Refused if they, or the themes on, changed
	// since.
	storeCollection: sameReleaseProcedure
		.input(
			createSelectSchema(collectionDrawings)
				.pick({ tagId: true, fingerprint: true })
				.extend(drawnWith),
		)
		.mutation(async ({ ctx, input }) =>
			logged(
				await storeCollectionOutcome(
					ctx.db,
					keeping(ctx),
					{ ...input, releaseStamp: input.stamp },
					collectionReads(ctx),
					ctx.bodyContentFault,
				),
				`The collection with tag ${input.tagId}`,
			),
		),
})
