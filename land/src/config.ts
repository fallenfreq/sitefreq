// A repo's landing settings, `land.config.json` at its root (land/README.md, "Settings").
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { TurnFailed } from './run.ts'

const command = z.string().min(1)

// A target is a branch only the lane moves: `fast-forward` takes the session's commits on top of
// it, `replace` rebuilds it from another branch with the step's commits.
const fastForward = z.strictObject({
	move: z.literal('fast-forward'),
	step: command.optional(),
	beforeMove: command.optional(),
})
const replace = z.strictObject({
	move: z.literal('replace'),
	from: z.string().min(1),
	step: command.optional(),
	beforeMove: command.optional(),
})

export const target = z.discriminatedUnion('move', [fastForward, replace])

export const landConfig = z.strictObject({
	// The workflow file whose run on a commit is the checks the target needs.
	checks: z.string().min(1),
	timeLimitMinutes: z.number().positive().default(30),
	targets: z.record(z.string().regex(/^[\w.-]+$/, 'A target is a plain branch name'), target),
})

export type LandConfig = z.infer<typeof landConfig>
export type Target = LandConfig['targets'][string]

export const CONFIG_FILE = 'land.config.json'

export function readConfig(root: string): LandConfig {
	const file = join(root, CONFIG_FILE)
	let text: string
	try {
		text = readFileSync(file, 'utf8')
	} catch {
		throw new TurnFailed(`No ${CONFIG_FILE} at the repo's root (${root})`)
	}
	let json: unknown
	try {
		json = JSON.parse(text)
	} catch (error) {
		throw new TurnFailed(`${file} isn't JSON: ${String(error)}`)
	}
	const parsed = landConfig.safeParse(json)
	if (!parsed.success) throw new TurnFailed(`${file}:\n${z.prettifyError(parsed.error)}`)
	return parsed.data
}
