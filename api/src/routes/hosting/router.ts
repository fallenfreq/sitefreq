import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { adminProcedure, router } from '../../config/trpc.js'
import { hostingOf, hostingProvider, KeyRefused } from '../../hosting/index.js'

// The Hosting page's calls (docs/hosting.md, "The site's key to its host"). Admins only. A key goes
// in and never out: only its end, as the host's own list of keys shows it.

const KEY_END = 4

export const adminHostingRouter = router({
	get: adminProcedure.query(async ({ ctx }) => {
		const hosting = await hostingOf(ctx.db, ctx.env).current()
		return {
			state: hosting.state,
			missing: hosting.state === 'host-missing' ? hosting.missing : [],
			words: hostingProvider.words,
			keyEnd:
				'connection' in hosting
					? hostingProvider.keyOf(hosting.connection).slice(-KEY_END)
					: null,
			// Only where a key can be pasted.
			keyPage: 'site' in hosting ? hostingProvider.keyPage(hosting.site) : null,
		}
	}),

	// The host takes the key before it's saved, so what's saved works.
	saveKey: adminProcedure
		.input(z.object({ key: z.string().trim().min(1, "Can't be empty").max(1000) }))
		.mutation(async ({ ctx, input: { key } }) => {
			const hosting = hostingOf(ctx.db, ctx.env)
			const { state } = await hosting.current()
			if (state !== 'none' && state !== 'saved')
				throw new TRPCError({
					code: 'PRECONDITION_FAILED',
					message:
						state === 'not-connected'
							? "The site isn't connected to its host, so a key can't be saved."
							: "The site's key is set in the hosting's settings, so one here wouldn't be used.",
				})
			try {
				await hosting.save(key)
			} catch (error) {
				if (!(error instanceof KeyRefused)) throw error
				throw new TRPCError({ code: 'PRECONDITION_FAILED', message: error.message })
			}
		}),
})
