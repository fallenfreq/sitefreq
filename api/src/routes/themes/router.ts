import { publicProcedure, router } from '../../config/trpc.js'
import { listCollapseThresholds } from '../../domain/collapseThresholds.js'
import { listEnabledTokens } from '../../domain/themeTokens.js'

// Public reads — palette enumeration isn't sensitive. Mutations will arrive
// later under adminProcedure when the theme editor exists.
export const themesRouter = router({
	// The tokens the editor offers, the same the stylesheet makes classes from.
	listEnabledTokens: publicProcedure.query(({ ctx }) => listEnabledTokens(ctx.db)),
	listCollapseThresholds: publicProcedure.query(({ ctx }) => listCollapseThresholds(ctx.db)),
})
