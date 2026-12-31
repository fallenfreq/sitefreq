import { z } from 'zod'
import { sealer, type Sealer } from './sealing.js'

const settings = z.object({
	SESSION_SECRET: z.string().min(32),
	SESSION_SECRET_PREVIOUS: z.string().min(32).optional(),
})

/** Seals values for one purpose with the site's secret (docs/auth.md, "Tokens at rest"). */
export function siteSealer(purpose: string, env: unknown): Promise<Sealer> {
	const { SESSION_SECRET, SESSION_SECRET_PREVIOUS } = settings.parse(env)
	return sealer(purpose, SESSION_SECRET, SESSION_SECRET_PREVIOUS)
}
