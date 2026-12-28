// The test site's own calls, joined to the platform's at /trpc (server/index.ts), all under one
// `testSite` name so a platform update can never clash with them (docs/sites.md, "Its calls").
import { publicProcedure, router } from '@sitefreq/api/server'
import { notes } from './schemas/notes.ts'

export const testSiteCalls = router({
	testSite: router({
		notes: router({
			// Every note, oldest first.
			list: publicProcedure.query(({ ctx: { db } }) =>
				db.select().from(notes).orderBy(notes.noteId),
			),
		}),
	}),
})
