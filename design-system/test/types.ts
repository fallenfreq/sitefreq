// What the types refuse, kept by `pnpm typecheck`: a line marked @ts-expect-error fails the check
// once it stops being an error. Node never runs this file.
import type { NameFamily, Semantic, TokenName, TokenStrengths } from '../tokens.ts'

export const names: TokenName[] = [
	'--sf-text-xl',
	'--sf-radius-full',
	'--sf-fg_on_danger',
	// @ts-expect-error -- a range's names are its own steps: text has no step 1
	'--sf-text-1',
	// @ts-expect-error -- radius has no step xl
	'--sf-radius-xl',
	// @ts-expect-error -- a name the spec hasn't
	'--sf-card-radius',
]

// @ts-expect-error -- a class named after a step comes only from a range
export const stepOnASetting: NameFamily = { family: 'room' }

export const semantic: Semantic = {
	kind: 'length',
	description: 'A setting',
	// @ts-expect-error -- a semantic token has no step to name a class after
	makes: [{ family: 'seeThrough' }],
}

export const strengths: TokenStrengths[] = [
	{ '--sf-border_color': '--sf-border_alpha' },
	// @ts-expect-error -- an alpha is a number
	{ '--sf-border_color': '--sf-shadow' },
	// @ts-expect-error -- only a colour has an alpha
	{ '--sf-border_alpha': '--sf-border_alpha' },
]
