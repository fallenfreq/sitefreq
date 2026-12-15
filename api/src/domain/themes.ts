import { eq } from 'drizzle-orm'
import { type Db, isUniqueViolation } from '../db.js'
import { type Theme, enabledThemes, themes } from '../schemas/theme.js'
import { ConflictError, NotFoundError, ValidationError } from './errors.js'

const ACTIVATION_CLASS_RE = /^[a-z][a-z0-9-]{0,62}$/
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

function assertValidActivationClass(value: string): void {
	if (!ACTIVATION_CLASS_RE.test(value))
		throw new ValidationError(`Theme class must match ${ACTIVATION_CLASS_RE} — got "${value}"`)
}

function assertValidVersion(value: string): void {
	if (!SEMVER_RE.test(value))
		throw new ValidationError(
			`Version must be semver (MAJOR.MINOR.PATCH[-pre]) — got "${value}"`,
		)
}

function deriveActivationClass(themeId: string): string {
	return `theme-${themeId.replace(/-/g, '').slice(0, 8)}`
}

// ─── Read ────────────────────────────────────────────────────────────────

export async function getTheme(db: Db, id: string): Promise<Theme | null> {
	const row = await db.select().from(themes).where(eq(themes.id, id)).get()
	return row ?? null
}

export async function getThemeOrThrow(db: Db, id: string): Promise<Theme> {
	const row = await getTheme(db, id)
	if (!row) throw new NotFoundError(`Theme ${id} not found`)
	return row
}

// The themes whose CSS is written, in order: the first is the main theme.
export async function listEnabledThemes(db: Db): Promise<Theme[]> {
	const rows = await db
		.select()
		.from(enabledThemes)
		.innerJoin(themes, eq(themes.id, enabledThemes.themeId))
		.orderBy(enabledThemes.position)
	return rows.map((row) => row.themes)
}

// Bump `updated_at` on a theme. Called by child-row mutators (token set,
// rule create/delete) so the parent row tracks descendant changes — drives
// CSS-cache invalidation downstream without per-table updatedAt columns.
// Returns the write, to go in one batch with the change (docs/database.md).
export function touchTheme(db: Db, themeId: string) {
	return db.update(themes).set({ updatedAt: new Date() }).where(eq(themes.id, themeId))
}

// ─── Write ───────────────────────────────────────────────────────────────
// One creation path. Callers may pin `id` (for import or seed reproducibility)
// or `activationClass` (for human-readable system-ish themes); both default to
// system-derived values otherwise. A new theme is installed, not enabled.
// `activationClass: null` is for the seed's Root alone, which has no class yet.

export interface CreateThemeInput {
	name: string
	id?: string
	version?: string
	activationClass?: string | null
}

export async function createTheme(
	db: Db,
	input: CreateThemeInput,
): Promise<{ id: string; version: string; activationClass: string | null }> {
	if (!input.name.trim()) throw new ValidationError('Theme name is required')

	const id = input.id ?? crypto.randomUUID()
	const version = input.version ?? '1.0.0'
	assertValidVersion(version)

	const activationClass =
		input.activationClass === undefined ? deriveActivationClass(id) : input.activationClass
	if (activationClass !== null) assertValidActivationClass(activationClass)

	try {
		await db.insert(themes).values({ id, version, name: input.name.trim(), activationClass })
	} catch (err) {
		if (isUniqueViolation(err)) throw new ConflictError(`Theme "${id}" already exists`)
		throw err
	}

	return { id, version, activationClass }
}

export async function setThemeVersion(db: Db, themeId: string, version: string): Promise<void> {
	assertValidVersion(version)
	const result = await db
		.update(themes)
		.set({ version, updatedAt: new Date() })
		.where(eq(themes.id, themeId))
		.returning({ id: themes.id })
	if (result.length === 0) throw new NotFoundError(`Theme ${themeId} not found`)
}

export async function renameTheme(db: Db, themeId: string, name: string): Promise<void> {
	if (!name.trim()) throw new ValidationError('Theme name is required')
	const result = await db
		.update(themes)
		.set({ name: name.trim(), updatedAt: new Date() })
		.where(eq(themes.id, themeId))
		.returning({ id: themes.id })
	if (result.length === 0) throw new NotFoundError(`Theme ${themeId} not found`)
}

// The enabled list's foreign key refuses it too; this check gives the reason.
export async function deleteTheme(db: Db, themeId: string): Promise<void> {
	await getThemeOrThrow(db, themeId)
	const enabled = await db
		.select({ themeId: enabledThemes.themeId })
		.from(enabledThemes)
		.where(eq(enabledThemes.themeId, themeId))
		.get()
	if (enabled) throw new ConflictError("An enabled theme can't be deleted: turn it off first")
	await db.delete(themes).where(eq(themes.id, themeId))
}

// The list is written in one query, and D1 takes at most 100 values: two a theme.
const MAX_ENABLED_THEMES = 50

// Replaces the whole enabled list, in one batch: the first theme is the main one. Positions come
// from the order sent. Each theme must be installed, and listed once; two enabled themes can't
// share a class, as the class decides where a theme applies. A theme with no class can only be
// the main one, which applies to the whole page.
export async function setEnabledThemes(db: Db, themeIds: readonly string[]): Promise<void> {
	if (themeIds.length === 0) throw new ValidationError('At least one theme must be enabled')
	if (themeIds.length > MAX_ENABLED_THEMES)
		throw new ValidationError(`At most ${MAX_ENABLED_THEMES} themes can be enabled`)
	if (new Set(themeIds).size !== themeIds.length)
		throw new ValidationError('A theme is listed more than once')

	const installed = new Map(
		(
			await db.select({ id: themes.id, activationClass: themes.activationClass }).from(themes)
		).map((t) => [t.id, t.activationClass]),
	)
	const classes = new Set<string>()
	for (const [position, id] of themeIds.entries()) {
		const activationClass = installed.get(id)
		if (activationClass === undefined) throw new NotFoundError(`Theme ${id} not found`)
		if (activationClass === null) {
			if (position > 0)
				throw new ValidationError(
					`Theme ${id} has no class, so it can only be the main theme`,
				)
			continue
		}
		if (classes.has(activationClass))
			throw new ConflictError(`Two enabled themes have the class "${activationClass}"`)
		classes.add(activationClass)
	}

	await db.batch([
		db.delete(enabledThemes),
		db
			.insert(enabledThemes)
			.values(themeIds.map((themeId, position) => ({ themeId, position }))),
	])
}
