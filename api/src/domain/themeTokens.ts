import { findToken } from '@sitefreq/design-system/tokens'
import { and, eq } from 'drizzle-orm'
import type { Db } from '../db.js'
import { type ThemeToken, enabledThemes, themeTokens } from '../schemas/theme.js'
import { NotFoundError, ValidationError } from './errors.js'
import { getThemeOrThrow, touchTheme } from './themes.js'

// ─── Read ────────────────────────────────────────────────────────────────

export async function listTokens(db: Db, themeId: string): Promise<ThemeToken[]> {
	return db.select().from(themeTokens).where(eq(themeTokens.themeId, themeId))
}

export async function listAllTokens(db: Db): Promise<ThemeToken[]> {
	return db.select().from(themeTokens).orderBy(themeTokens.themeId, themeTokens.name)
}

// The tokens the enabled themes set, one a name: the first theme in the list that sets it gives
// its value. Classes and the editor's options come from these, so a token only a later theme
// sets has them too; where no theme around an element sets it, its classes give the default.
export async function listEnabledTokens(db: Db): Promise<ThemeToken[]> {
	const rows = await db
		.select({ token: themeTokens })
		.from(enabledThemes)
		.innerJoin(themeTokens, eq(themeTokens.themeId, enabledThemes.themeId))
		.orderBy(enabledThemes.position, themeTokens.name)
	const byName = new Map<string, ThemeToken>()
	for (const { token } of rows) if (!byName.has(token.name)) byName.set(token.name, token)
	return [...byName.values()]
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
