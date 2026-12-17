import { type TokenKind, findToken } from '@sitefreq/design-system/tokens'
import { and, eq } from 'drizzle-orm'
import type { Db } from '../db.js'
import { type ThemeToken, themeTokens } from '../schemas/theme.js'
import { tokenDeclarations } from './css/themeTokensCss.js'
import { NotFoundError, ValidationError } from './errors.js'
import type { ThemeFile } from './themeFile.js'
import { readThemeFiles } from './themeRead.js'
import { getThemeOrThrow, listEnabledThemes, touchTheme } from './themes.js'

// ─── Read ────────────────────────────────────────────────────────────────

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

export async function getToken(db: Db, themeId: string, name: string): Promise<ThemeToken | null> {
	const row = await db
		.select()
		.from(themeTokens)
		.where(and(eq(themeTokens.themeId, themeId), eq(themeTokens.name, name)))
		.get()
	return row ?? null
}

// ─── Write ───────────────────────────────────────────────────────────────
// `setToken` is upsert by (themeId, name) — the natural shape for theme
// editing (set or update a value). Removal is `unsetToken`. A token is one the spec has
// (design-system/tokens.ts), and its kind is the spec's.

export interface SetTokenInput {
	themeId: string
	name: string
	value: string
}

export async function setToken(db: Db, input: SetTokenInput): Promise<void> {
	const token = findToken(input.name)
	if (!token)
		throw new ValidationError(
			`${input.name} isn't a token the spec has (design-system/tokens.ts)`,
		)
	if (!input.value.trim()) throw new ValidationError('Token value is required')
	await getThemeOrThrow(db, input.themeId)

	await db.batch([
		db
			.insert(themeTokens)
			.values({
				themeId: input.themeId,
				name: input.name,
				value: input.value.trim(),
				kind: token.kind,
			})
			.onConflictDoUpdate({
				target: [themeTokens.themeId, themeTokens.name],
				set: { value: input.value.trim(), kind: token.kind },
			}),
		touchTheme(db, input.themeId),
	])
}

export async function unsetToken(db: Db, themeId: string, name: string): Promise<void> {
	if (!(await getToken(db, themeId, name)))
		throw new NotFoundError(`Token ${name} not found on theme ${themeId}`)

	await db.batch([
		db
			.delete(themeTokens)
			.where(and(eq(themeTokens.themeId, themeId), eq(themeTokens.name, name))),
		touchTheme(db, themeId),
	])
}
