import { TOKEN_KINDS, findToken } from '@sitefreq/design-system/tokens'
import { z } from 'zod'

/** A token the enabled themes set: its name, its value as the stylesheet writes it, its kind. */
export const enabledToken = z.object({
	name: z.string(),
	value: z.string(),
	kind: z.enum(TOKEN_KINDS),
})
export type EnabledToken = z.infer<typeof enabledToken>

// The tokens the enabled themes set, one a name, each with its value as the stylesheet writes it
// and its kind the spec's: the first theme in the list that sets it gives its value. Classes and
// the editor's options come from these, so a token only a later theme sets has them too; where no
// theme around an element sets it, its classes give the default. Built and stored with the
// stylesheet, which the server sends as stored (T-201's "What's stored with the stylesheet").
// Made from each enabled theme's token declarations, in the list's order, as the stylesheet
// writes them (tokenDeclarations).
export function enabledTokensOf(
	enabledThemesTokens: readonly (readonly [string, string][])[],
): EnabledToken[] {
	const byName = new Map<string, EnabledToken>()
	for (const declarations of enabledThemesTokens)
		for (const [name, value] of declarations) {
			// A shadow token's roles are no tokens of their own.
			const token = findToken(name)
			if (token && !byName.has(name)) byName.set(name, { name, value, kind: token.kind })
		}
	return [...byName.values()]
}
