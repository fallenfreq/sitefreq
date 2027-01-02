import { z } from 'zod'

const d1DatabaseSchema = z.custom<D1Database>(
	(value) => typeof value === 'object' && value !== null && 'prepare' in value,
	{ error: 'Invalid D1Database instance' },
)

// The platform's own settings, which every call needs. A site's code reads its own from the
// calls' context (`env`), so a setting only it uses stops only what uses it.
const platformEnvSchema = z.object({ DB: d1DatabaseSchema })

export const platformEnv = (env: unknown) => platformEnvSchema.parse(env)

const kvNamespaceSchema = z.custom<KVNamespace>(
	(value) => typeof value === 'object' && value !== null && 'getWithMetadata' in value,
)

// Where uploaded pictures are kept, or none: a site from before there were any, or one that hasn't
// set it up, keeps working without it.
export const pictureStorage = (env: Readonly<Record<string, unknown>>): KVNamespace | undefined =>
	kvNamespaceSchema.safeParse(env['PICTURES']).data

const sendEmailSchema = z.custom<SendEmail>(
	(value) => typeof value === 'object' && value !== null && 'send' in value,
)

// The host's own email (docs/hosting.md, "Email"), or none: a site offers it only when its config
// has it.
export const emailBinding = (env: unknown): SendEmail | undefined =>
	z.object({ EMAIL: sendEmailSchema }).safeParse(env).data?.EMAIL

// Where drawings made ahead of time are kept (T-306), or none: without it nothing is drawn ahead of
// time, and pages are answered undrawn.
export const drawingStorage = (env: Readonly<Record<string, unknown>>): KVNamespace | undefined =>
	kvNamespaceSchema.safeParse(env['DRAWINGS']).data
