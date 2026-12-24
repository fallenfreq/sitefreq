import { z } from 'zod'
import { adminProcedure, router } from '../../config/trpc.js'
import { STOP_KINDS, storedStop, storedWarnings } from '../../domain/buildWarnings.js'
import { ConflictError } from '../../domain/errors.js'
import {
	publishThemes,
	readDesignForRebuild,
	readSiteThemes,
	startDesign,
	storeBuildStop,
	storeStylesheet,
} from '../../domain/siteDesign.js'
import { readThemeRows } from '../../domain/themeRead.js'
import { deleteThemeRelease, readInstallState, storeThemeRelease } from '../../domain/themeStore.js'
import { enabledToken } from '../../domain/themeTokens.js'
import { releaseId, themeId, themeReleaseRows } from './themeReleaseRows.js'

// The rebuild after an update (T-201): an admin's browser asks whether the stored stylesheet was
// built by this release, builds it and its token list from the design when it wasn't, and sends
// them to be stored, with what the build warned about; or why it stopped (T-206).
// What every design save says: the version it was made from, the tab, and the build that made it.
const designSave = z.object({
	madeFromVersion: z.int().nonnegative(),
	savedFrom: z.uuid(),
	stamp: z.string().min(1),
})

// A stylesheet a page built, as it's sent to be stored.
const builtStylesheet = z.object({
	css: z.string(),
	enabledTokens: z.array(enabledToken),
	warnings: storedWarnings,
})

// A page from an older release would store what its own code built.
async function refuseAnOlderRelease(ctx: { buildStamp: () => Promise<string> }, stamp: string) {
	if (stamp !== (await ctx.buildStamp()))
		throw new ConflictError('This page is from an older release of the site: reload it')
}

export const siteDesignRouter = router({
	// Built by this release, with its warnings; stopped, and why; due, with the design to build from;
	// or new, with no theme on. The last two with the stamp of the build running here.
	rebuildInput: adminProcedure.query(async ({ ctx }) => {
		const buildStamp = await ctx.buildStamp()
		const design = await readDesignForRebuild(ctx.db, buildStamp)
		return design.state === 'due' || design.state === 'new' ? { ...design, buildStamp } : design
	}),

	// Stored as a design save, from a page of this release only.
	storeStylesheet: adminProcedure
		.input(designSave.extend(builtStylesheet.shape))
		.mutation(async ({ ctx, input }) => {
			await refuseAnOlderRelease(ctx, input.stamp)
			await storeStylesheet(ctx.db, input)
			await ctx.dropCachedStylesheet()
		}),

	// Why this release's build stopped, stored so admins' pages don't build again until the design
	// or the release changes. The stored stylesheet stays.
	storeBuildStop: adminProcedure
		.input(designSave.extend({ kind: z.enum(STOP_KINDS), why: storedStop.shape.why }))
		.mutation(async ({ ctx, input }) => {
			await refuseAnOlderRelease(ctx, input.stamp)
			await storeBuildStop(ctx.db, input)
		}),

	// ─── Installing a theme (T-180) ──────────────────────────────────────
	// An admin's browser checks the file (themeInstall.ts) with the two reads below, then sends its
	// rows. After a lost answer it reads again before trying again.

	// The design's version and a theme's installed releases.
	installState: adminProcedure
		.input(z.object({ themeId }))
		.query(({ ctx, input }) => readInstallState(ctx.db, input.themeId)),

	// Releases' rows, whether they're on or off. They're bound to one query, and D1 takes at most 100
	// values; the check asks for one at a time.
	releaseRows: adminProcedure
		.input(z.object({ releaseIds: z.array(releaseId).min(1).max(10) }))
		.query(({ ctx, input }) => readThemeRows(ctx.db, input.releaseIds)),

	// Stored whole, off, as a design save, from a page of this release only, as its checks are that
	// release's.
	installTheme: adminProcedure
		.input(designSave.extend({ rows: themeReleaseRows }))
		.mutation(async ({ ctx, input }) => {
			await refuseAnOlderRelease(ctx, input.stamp)
			await storeThemeRelease(ctx.db, input)
		}),

	// ─── The themes page (T-232) ─────────────────────────────────────────

	// The design's version, the themes that are on, every installed release, and the stylesheet's
	// warnings.
	themes: adminProcedure.query(async ({ ctx }) => readSiteThemes(ctx.db, await ctx.buildStamp())),

	// Which themes are on, in order, with the stylesheet the admin's page built from them, stored as
	// one design save, from a page of this release only. The list's rules say if it can't be.
	publishThemes: adminProcedure
		.input(designSave.extend({ ...builtStylesheet.shape, releaseIds: z.array(releaseId) }))
		.mutation(async ({ ctx, input }) => {
			await refuseAnOlderRelease(ctx, input.stamp)
			await publishThemes(ctx.db, input)
			await ctx.dropCachedStylesheet()
		}),

	// A release that's off, and its theme with its last one.
	deleteRelease: adminProcedure
		.input(designSave.extend({ releaseId }))
		.mutation(async ({ ctx, input }) => {
			await refuseAnOlderRelease(ctx, input.stamp)
			await deleteThemeRelease(ctx.db, input)
		}),

	// ─── A new site ──────────────────────────────────────────────────────

	// A new site's first themes turned on (T-181), once they're installed, from a page of this release.
	startDesign: adminProcedure
		.input(designSave.extend({ releaseIds: z.array(releaseId).min(1).max(10) }))
		.mutation(async ({ ctx, input }) => {
			await refuseAnOlderRelease(ctx, input.stamp)
			await startDesign(ctx.db, input)
		}),
})
