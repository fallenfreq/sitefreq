import { createSelectSchema } from 'drizzle-orm/zod'
import { z } from 'zod'
import { adminProcedure, publicProcedure, router } from '../../config/trpc.js'
import { makesNewer } from '../../domain/saveOrder.js'
import { addedEntryId } from '../../domain/siteData/addedEntries.js'
import { siteDataEntryId } from '../../domain/siteData/entries.js'
import { listSettingUses } from '../../domain/siteData/pageUses.js'
import {
	addEntry,
	deleteEntry,
	listEntries,
	readSiteData,
	saveAddedEntry,
	saveEntry,
} from '../../domain/siteData/siteData.js'
import { siteData } from '../../schemas/siteData.js'

const saveInput = createSelectSchema(siteData, {
	savedFrom: (column) => column.pipe(z.uuid()),
	version: (column) => column.min(1),
})
const order = {
	version: z.int().nonnegative(),
	newVersion: saveInput.shape.version,
	savedFrom: saveInput.shape.savedFrom,
}

// A value travels as its JSON text, both ways, as superjson, which carries the calls, refuses some names
// a value may have (`constructor`).
const jsonText = z.string().transform((text, context): unknown => {
	try {
		return JSON.parse(text)
	} catch {
		context.addIssue({ code: 'custom', message: 'Must be valid JSON' })
		return z.NEVER
	}
})
const added = { id: addedEntryId, type: jsonText, value: jsonText }

export const publicSiteDataRouter = router({
	// Every entry's value, as JSON text, for a page that came without them (the client's siteData/).
	get: publicProcedure.query(async ({ ctx }) => (await readSiteData(ctx.db)).json),
})

export const adminSiteDataRouter = router({
	list: adminProcedure.query(({ ctx }) => listEntries(ctx.db)),

	// The components' settings that pages give a value of the data.
	settingUses: adminProcedure.query(({ ctx }) => listSettingUses(ctx.db)),

	// One of the platform's. The value is checked by what its entry takes, in the domain, which words
	// why not.
	save: adminProcedure
		.input(z.object({ id: siteDataEntryId, value: jsonText, ...order }).refine(...makesNewer))
		.mutation(({ ctx, input: { id, value, ...order } }) => saveEntry(ctx.db, id, value, order)),

	// Those an admin adds, each with a type of its own that its value is checked by.
	add: adminProcedure
		.input(z.object({ ...added, savedFrom: order.savedFrom }))
		.mutation(({ ctx, input: { id, savedFrom, ...entry } }) =>
			addEntry(ctx.db, id, entry, savedFrom),
		),

	saveAdded: adminProcedure
		.input(z.object({ ...added, ...order }).refine(...makesNewer))
		.mutation(({ ctx, input: { id, type, value, ...order } }) =>
			saveAddedEntry(ctx.db, id, { type, value }, order),
		),

	delete: adminProcedure
		.input(z.object({ id: addedEntryId }))
		.mutation(async ({ ctx, input: { id } }) => {
			await deleteEntry(ctx.db, id)
			return { id }
		}),
})
