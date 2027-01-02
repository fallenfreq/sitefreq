import { z } from 'zod'
import { adminProcedure, router } from '../../config/trpc.js'
import { hostingOf, withHostKey } from '../../hosting/index.js'
import { logReader, logRow } from '../../logs/index.js'

// The site's recent logs, for its Logs page (docs/hosting.md, "Logs"). Admins only: entries hold
// account ids and browsers.

const LOG_ROWS_A_PAGE = 50

export const adminLogsRouter = router({
	list: adminProcedure
		.input(
			z.object({
				problemsOnly: z.boolean(),
				older: z.string().max(200).nullish(),
			}),
		)
		.query(async ({ input, ctx }) => {
			const answer = await withHostKey(
				await hostingOf(ctx.db, ctx.env).current(),
				(connection) =>
					logReader(connection).read({
						problemsOnly: input.problemsOnly,
						count: LOG_ROWS_A_PAGE,
						older: input.older ?? null,
					}),
			)
			if ('problem' in answer) return { connected: false as const, ...answer.problem }
			const { entries, older } = answer.done
			return { connected: true as const, rows: entries.map(logRow), older }
		}),
})
