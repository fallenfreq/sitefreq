import { createSelectSchema } from 'drizzle-orm/zod'
import { z } from 'zod'
import { adminProcedure, publicProcedure, router } from '../../config/trpc.js'
import { makesNewer } from '../../domain/saveOrder.js'
import { siteDataEntryId } from '../../domain/siteData/entries.js'
import { listEntries, readSiteData, saveEntry } from '../../domain/siteData/siteData.js'
import { siteData } from '../../schemas/siteData.js'

const saveInput = createSelectSchema(siteData, {
	savedFrom: (column) => column.pipe(z.uuid()),
	version: (column) => column.min(1),
})

export const publicSiteDataRouter = router({
	// Every entry's value, for a page that came without them (the client's siteData/).
	get: publicProcedure.query(({ ctx }) => readSiteData(ctx.db)),
})

export const adminSiteDataRouter = router({
	list: adminProcedure.query(({ ctx }) => listEntries(ctx.db)),

	// The value is checked by what its entry takes, in the domain, which words why not.
	save: adminProcedure
		.input(
			z
				.object({
					id: siteDataEntryId,
					value: z.unknown(),
					version: z.int().nonnegative(),
					newVersion: saveInput.shape.version,
					savedFrom: saveInput.shape.savedFrom,
				})
				.refine(...makesNewer),
		)
		.mutation(({ ctx, input: { id, value, ...order } }) => saveEntry(ctx.db, id, value, order)),
})
