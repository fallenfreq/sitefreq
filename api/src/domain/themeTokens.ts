import { findToken } from '@sitefreq/design-system/tokens'
import { and, eq } from 'drizzle-orm'
import type { Db } from '../db.js'
import { type ThemeToken, themeTokens } from '../schemas/theme.js'
import { NotFoundError, ValidationError } from './errors.js'
import { getThemeOrThrow, touchTheme } from './themes.js'

// ─── Read ────────────────────────────────────────────────────────────────

export async function listTokens(db: Db, themeId: string): Promise<ThemeToken[]> {
	return db.select().from(themeTokens).where(eq(themeTokens.themeId, themeId))
}

export async function listAllTokens(db: Db): Promise<ThemeToken[]> {
	return db.select().from(themeTokens).orderBy(themeTokens.themeId, themeTokens.name)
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
