// A new site's design (docs/themes.md, "A new site's design"), set up by the deploy's stylesheet step
// (stylesheet.ts) in its copy of the site's tables: the same installs and the same save that turns the
// themes on as the first admin's page makes (client/src/services/designSetup.ts), straight to the copy.
import { drizzle } from 'drizzle-orm/d1'
import { z } from 'zod'
import { installPlatformThemes } from '../domain/platformInstall.js'
import { PLATFORM_MODES } from '../domain/platformReleases.js'
import { installCallsOf } from '../domain/seed.js'
import { type DesignForRebuild, readDesignForRebuild, startDesign } from '../domain/siteDesign.js'
import { siteDesign } from '../schemas/siteDesign.js'
import type { MemoryD1 } from './d1Memory.js'
import { inserts } from './sqlFile.js'

const highest = z.tuple([z.object({ id: z.number().nullable() })])

/** A new site set up in a copy of its tables: what to store in the site's database, with the
 * stylesheet built from `design`. */
export interface NewSiteSetup {
	/** The inserts of the rows the setup added. The design record's own update isn't among them: the
	 * stylesheet's save makes it. */
	added: string[]
	/** The design set up, to build the stylesheet from. */
	design: Extract<DesignForRebuild, { state: 'due' }>
	/** The version the site's database is at, which the save is made from: the copy's was raised by
	 * the setup's own saves. */
	madeFromVersion: number
}

/**
 * Sets up the design of the new site `copy` holds, at the design's version `version` (its "new"
 * answer), as the build with `stamp`. `tables` are the tables copied, in an order their rows can be
 * inserted in.
 */
export async function setUpNewSite(
	copy: MemoryD1,
	{ tables, version, stamp }: { tables: string[]; version: number; stamp: string },
): Promise<NewSiteSetup> {
	// The setup only inserts (an install leaves a release already installed, and the list it
	// replaces is empty), and SQLite numbers a new row after a table's highest, so what it added is above.
	const before = new Map<string, number>()
	for (const table of tables) {
		const { results } = await copy.prepare(`SELECT max(rowid) AS id FROM ${table}`).all()
		before.set(table, highest.parse(results)[0].id ?? 0)
	}

	const db = drizzle(copy)
	const releaseIds = await installPlatformThemes(installCallsOf(db))
	// The design's version, which each install raised.
	const record = await db.select({ version: siteDesign.version }).from(siteDesign).get()
	if (!record) throw new Error('The design record is missing')
	await startDesign(db, {
		releaseIds,
		modes: PLATFORM_MODES,
		madeFromVersion: record.version,
		savedFrom: null,
	})
	// With themes on and the stylesheet's stamp cleared, it's due (readDesignForRebuild).
	const design = await readDesignForRebuild(db, stamp)
	if (design.state !== 'due') throw new Error(`The design set up is ${design.state}, not due`)

	const added: string[] = []
	for (const table of tables) {
		const { results } = await copy
			.prepare(`SELECT * FROM ${table} WHERE rowid > ? ORDER BY rowid`)
			.bind(before.get(table))
			.all()
		added.push(...inserts(table, results))
	}
	return { added, design, madeFromVersion: version }
}
