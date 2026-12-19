import { z } from 'zod'
import { adminProcedure, router } from '../../config/trpc.js'
import { ConflictError } from '../../domain/errors.js'
import { readDesignForRebuild, storeStylesheet } from '../../domain/siteDesign.js'
import { enabledToken } from '../../domain/themeTokens.js'

// The rebuild after an update (T-201): an admin's browser asks whether the stored stylesheet was
// built by this release, builds it and its token list from the design when it wasn't, and sends
// them to be stored.
export const siteDesignRouter = router({
	// Up to date, or the design to build from and the stamp of the build running here.
	rebuildInput: adminProcedure.query(async ({ ctx }) => {
		const buildStamp = await ctx.buildStamp()
		const design = await readDesignForRebuild(ctx.db, buildStamp)
		return design === null
			? { upToDate: true as const }
			: { upToDate: false as const, buildStamp, ...design }
	}),

	// Stored as a design save, from a page of this release only: one from an older release would
	// store what its own code built.
	storeStylesheet: adminProcedure
		.input(
			z.object({
				css: z.string(),
				enabledTokens: z.array(enabledToken),
				madeFromVersion: z.int().nonnegative(),
				savedFrom: z.uuid(),
				stamp: z.string().min(1),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			if (input.stamp !== (await ctx.buildStamp()))
				throw new ConflictError('This page is from an older release of the site: reload it')
			await storeStylesheet(ctx.db, input)
			await ctx.dropCachedStylesheet()
		}),
})
