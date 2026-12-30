// Which pages use the site's saved data (T-316), so a change that would leave a gap in one is refused, and the
// Data page can say where a value goes in a component's setting.
import {
	type DataUse,
	type DataValues,
	type SettingUse,
	textAt,
	usesInPage,
	valueAt,
} from '@sitefreq/shared/dataInText'
import { pagesInWords } from '@sitefreq/shared/pageNames'
import { ne } from 'drizzle-orm'
import { z } from 'zod'
import type { Db } from '../../db.js'
import { sitePages } from '../../schemas/page.js'
import { ValidationError } from '../errors.js'

const NONE = '[]'
const storedUses: z.ZodType<DataUse[]> = z.array(
	z.union([
		z.string(),
		z.object({ path: z.string(), component: z.string(), setting: z.string() }),
	]),
)

/** What a save writes of a page beside its content: what it uses of the data. */
export const dataPathsValue = (contentJson: string) => ({
	dataPaths: JSON.stringify(usesInPage(JSON.parse(contentJson))),
})

// Each page that uses the data, by name, with its uses.
const pagesUsingData = async (db: Db) => {
	const pages = await db
		.select({ name: sitePages.name, dataPaths: sitePages.dataPaths })
		.from(sitePages)
		.where(ne(sitePages.dataPaths, NONE))
		.orderBy(sitePages.name)
	return pages.map(({ name, dataPaths }) => ({
		name,
		uses: storedUses.parse(JSON.parse(dataPaths)),
	}))
}

// Whether there's something there for the use: a sentence shows a text or a number, a setting takes anything.
const isThere = (use: DataUse, values: DataValues) =>
	(typeof use === 'string' ? textAt(values, use) : valueAt(values, use.path)) !== undefined

/** Refuses a change of the data that takes away a value a page uses, naming the pages. A path that has
 * no value now, such as a misspelt one, loses nothing. */
export async function refuseGaps(
	db: Db,
	before: DataValues,
	after: DataValues,
	toDo: string,
): Promise<void> {
	const pagesByPath = new Map<string, Set<string>>()
	for (const { name, uses } of await pagesUsingData(db))
		for (const use of uses)
			if (isThere(use, before) && !isThere(use, after)) {
				const path = typeof use === 'string' ? use : use.path
				pagesByPath.set(path, (pagesByPath.get(path) ?? new Set()).add(name))
			}
	if (pagesByPath.size === 0) return
	const lines = [...pagesByPath].map(
		([path, names]) =>
			`Pages use ${path}: ${pagesInWords([...names])}. Take it off them before you ${toDo}.`,
	)
	throw new ValidationError(lines.join('\n'))
}

/** A component's setting that pages give a whole value of the data. */
export interface SettingUseOnPages extends SettingUse {
	/** The pages, in words. */
	pages: string
}

/** Every one. What the setting takes only the site's own code says, so a browser checks the values. */
export async function listSettingUses(db: Db): Promise<SettingUseOnPages[]> {
	const found = new Map<string, { use: SettingUse; names: string[] }>()
	for (const { name, uses } of await pagesUsingData(db))
		for (const use of uses) {
			if (typeof use === 'string') continue
			const key = JSON.stringify(use)
			const names = found.get(key)?.names ?? []
			found.set(key, { use, names: [...names, name] })
		}
	return [...found.values()].map(({ use, names }) => ({ ...use, pages: pagesInWords(names) }))
}
