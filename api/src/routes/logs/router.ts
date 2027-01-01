import { z } from 'zod'
import { adminProcedure, router } from '../../config/trpc.js'
import { hostingOf } from '../../hosting/index.js'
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
			const hosting = await hostingOf(ctx.db, ctx.env).current()
			if (hosting.state !== 'host' && hosting.state !== 'saved')
				return { connected: false as const, why: hosting.state }
			try {
				const { entries, older } = await logReader(hosting.connection).read({
					problemsOnly: input.problemsOnly,
					count: LOG_ROWS_A_PAGE,
					older: input.older ?? null,
				})
				return { connected: true as const, rows: entries.map(logRow), older }
			} catch (error) {
				if (!(error instanceof LogsRefused)) throw error
				// The page says where it's replaced: where it was set.
				return {
					connected: false as const,
					why: 'refused' as const,
					refusal: error.message,
					setInHost: hosting.state === 'host',
				}
			}
		}),
})
