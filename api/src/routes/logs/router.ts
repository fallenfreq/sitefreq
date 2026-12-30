import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { adminProcedure, router } from '../../config/trpc.js'
import { logReader, logRow, LogsRefused } from '../../logs/index.js'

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
			const reader = logReader(ctx.env)
			if (!reader) return { connected: false as const }
			try {
				const { entries, older } = await reader.read({
					problemsOnly: input.problemsOnly,
					count: LOG_ROWS_A_PAGE,
					older: input.older ?? null,
				})
				return { connected: true as const, rows: entries.map(logRow), older }
			} catch (error) {
				if (!(error instanceof LogsRefused)) throw error
				throw new TRPCError({ code: 'PRECONDITION_FAILED', message: error.message })
			}
		}),
})
