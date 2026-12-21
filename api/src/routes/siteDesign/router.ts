import { z } from 'zod'
import { adminProcedure, router } from '../../config/trpc.js'
import { STOP_KINDS, storedStop, storedWarnings } from '../../domain/buildWarnings.js'
import { ConflictError } from '../../domain/errors.js'
import { readDesignForRebuild, storeBuildStop, storeStylesheet } from '../../domain/siteDesign.js'
import { enabledToken } from '../../domain/themeTokens.js'

// The rebuild after an update (T-201): an admin's browser asks whether the stored stylesheet was
// built by this release, builds it and its token list from the design when it wasn't, and sends
// them to be stored, with what the build warned about; or why it stopped (T-206).
// What every design save says: the version it was made from, the tab, and the build that made it.
const designSave = z.object({
	madeFromVersion: z.int().nonnegative(),
	savedFrom: z.uuid(),
	stamp: z.string().min(1),
})

// A page from an older release would store what its own code built.
async function refuseAnOlderRelease(ctx: { buildStamp: () => Promise<string> }, stamp: string) {
	if (stamp !== (await ctx.buildStamp()))
		throw new ConflictError('This page is from an older release of the site: reload it')
}

export const siteDesignRouter = router({
	// Built by this release, with its warnings; stopped, and why; or due, with the design to build
	// from and the stamp of the build running here.
	rebuildInput: adminProcedure.query(async ({ ctx }) => {
		const buildStamp = await ctx.buildStamp()
		const design = await readDesignForRebuild(ctx.db, buildStamp)
		return design.state === 'due' ? { ...design, buildStamp } : design
	}),

	// Stored as a design save, from a page of this release only.
	storeStylesheet: adminProcedure
		.input(
			designSave.extend({
				css: z.string(),
				enabledTokens: z.array(enabledToken),
				warnings: storedWarnings,
			}),
		)
		.mutation(async ({ ctx, input }) => {
			await refuseAnOlderRelease(ctx, input.stamp)
			await storeStylesheet(ctx.db, input)
			await ctx.dropCachedStylesheet()
		}),

	// Why this release's build stopped, stored so admins' pages don't build again until the design
	// or the release changes. The stored stylesheet stays.
	storeBuildStop: adminProcedure
		.input(designSave.extend({ kind: z.enum(STOP_KINDS), why: storedStop.shape.why }))
		.mutation(async ({ ctx, input }) => {
			await refuseAnOlderRelease(ctx, input.stamp)
			await storeBuildStop(ctx.db, input)
		}),
})
