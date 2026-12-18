import { type TokenKind, findToken } from '@sitefreq/design-system/tokens'
import type { Db } from '../db.js'
import { tokenDeclarations } from './css/themeTokensCss.js'
import type { ThemeFile } from './themeFile.js'
import { readThemeFiles } from './themeRead.js'
import { listEnabledThemes } from './themes.js'

// The tokens the enabled themes set, one a name, each with its value as the stylesheet writes it
// and its kind the spec's: the first theme in the list that sets it gives its value. Classes and
// the editor's options come from these, so a token only a later theme sets has them too; where no
// theme around an element sets it, its classes give the default. The type is left unnamed: the
// client's types are made from the API's answers, and a name here isn't one it can reach.
export function enabledTokensOf(enabledThemes: readonly ThemeFile[]) {
	const byName = new Map<string, { name: string; value: string; kind: TokenKind }>()
	for (const file of enabledThemes)
		for (const [name, value] of tokenDeclarations(file)) {
			// A shadow token's roles are no tokens of their own.
			const token = findToken(name)
			if (token && !byName.has(name)) byName.set(name, { name, value, kind: token.kind })
		}
	return [...byName.values()]
}

export async function listEnabledTokens(db: Db) {
	const enabled = await listEnabledThemes(db)
	return enabledTokensOf(
		await readThemeFiles(
			db,
			enabled.map(({ id }) => id),
		),
	)
}
