import { z } from 'zod'

const d1DatabaseSchema = z.custom<D1Database>(
	(value) => typeof value === 'object' && value !== null && 'prepare' in value,
	{ error: 'Invalid D1Database instance' },
)

// The platform's own settings, which every call needs. A site's code reads its own from the
// calls' context (`env`), so a setting only it uses stops only what uses it.
const platformEnvSchema = z.object({ DB: d1DatabaseSchema })

export const platformEnv = (env: unknown) => platformEnvSchema.parse(env)
