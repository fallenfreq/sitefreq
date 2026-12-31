import { MAX_PICTURE_BYTES, MAX_PICTURE_SIZE_IN_WORDS } from '@sitefreq/shared/uploads'
import { TRPCError } from '@trpc/server'
import { eq } from 'drizzle-orm'
import { createSelectSchema } from 'drizzle-orm/zod'
import { z } from 'zod'
import { pictureStorage } from '../../config/envs.js'
import { adminProcedure, router } from '../../config/trpc.js'
import { NotFoundError, ValidationError } from '../../domain/errors.js'
import {
	deletePicture,
	listPictures,
	pagesUsing,
	PictureNotKept,
	pictureTypeOf,
	spaceUsed,
	storePicture,
} from '../../domain/pictures.js'
import { errorForLogs } from '../../errorForLogs.js'
import { nameRule } from '../../lib/index.js'
import { sitePictures } from '../../schemas/picture.js'

const pictureInput = createSelectSchema(sitePictures, {
	name: nameRule,
	description: (column) => column.trim(),
})

// A form's fields arrive as text.
const pixels = z.coerce.number().int().min(1).max(100_000)
const newPicture = pictureInput
	.pick({ name: true, description: true })
	.extend({ width: pixels, height: pixels, file: z.instanceof(File) })

const pictureForm = z
	.instanceof(FormData)
	.transform((form): unknown => Object.fromEntries(form))
	.pipe(newPicture)

// What KV says when the free plan's writes for the day are used.
const isDaysLimit = (error: unknown) =>
	error instanceof Error && /limit exceeded for the day/i.test(error.message)

const storageOf = (env: Parameters<typeof pictureStorage>[0]) => {
	const storage = pictureStorage(env)
	if (storage) return storage
	throw new TRPCError({
		code: 'PRECONDITION_FAILED',
		message: "This site has nowhere to keep pictures: its picture storage isn't set up",
	})
}

export const adminPicturesRouter = router({
	list: adminProcedure
		.input(
			z.object({
				search: z.string().max(500).default(''),
				isUnused: z.boolean().default(false),
				cursor: pictureInput.pick({ createdAt: true, pictureId: true }).nullish(),
			}),
		)
		.query(({ input: { cursor, ...input }, ctx }) =>
			listPictures(ctx.db, { ...input, after: cursor ?? undefined }),
		),

	space: adminProcedure.query(({ ctx }) => spaceUsed(ctx.db)),

	uses: adminProcedure
		.input(pictureInput.pick({ pictureId: true }))
		.query(({ input, ctx }) => pagesUsing(ctx.db, input.pictureId)),

	delete: adminProcedure
		.input(pictureInput.pick({ pictureId: true }))
		.mutation(async ({ input: { pictureId }, ctx }) => {
			await deletePicture(ctx.db, storageOf(ctx.env), pictureId)
			return { pictureId }
		}),

	// What it's offered as the next time it's used; the pages using it keep their own.
	describe: adminProcedure
		.input(pictureInput.pick({ pictureId: true, description: true }))
		.mutation(async ({ input: { pictureId, description }, ctx }) => {
			const changed = await ctx.db
				.update(sitePictures)
				.set({ description })
				.where(eq(sitePictures.pictureId, pictureId))
				.returning({ pictureId: sitePictures.pictureId })
				.get()
			if (!changed) throw new NotFoundError('Picture not found')
			return changed
		}),

	// A form, as a call's JSON can't hold a file. Sent as it's to be kept: the browser has made it
	// smaller, which takes more time than a request has here.
	add: adminProcedure.input(pictureForm).mutation(async ({ input, ctx }) => {
		const storage = storageOf(ctx.env)
		const { file, ...said } = input
		if (file.size > MAX_PICTURE_BYTES)
			throw new ValidationError(`A picture can be at most ${MAX_PICTURE_SIZE_IN_WORDS}`)
		const bytes = await file.arrayBuffer()
		const contentType = pictureTypeOf(new Uint8Array(bytes))
		if (!contentType)
			throw new ValidationError("This isn't a JPEG, PNG, WebP, GIF or SVG picture")
		try {
			return await storePicture(ctx.db, storage, bytes, { ...said, contentType })
		} catch (error) {
			if (!(error instanceof PictureNotKept)) throw error
			console.error('A picture was not kept:', errorForLogs(error.cause))
			throw isDaysLimit(error.cause)
				? new TRPCError({
						code: 'TOO_MANY_REQUESTS',
						message: "Today's limit for adding pictures is used up. Try again tomorrow",
					})
				: new TRPCError({
						code: 'SERVICE_UNAVAILABLE',
						message:
							"The picture couldn't be kept. The site's picture storage may be full",
					})
		}
	}),
})
