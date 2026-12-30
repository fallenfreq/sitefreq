// Which pages use the site's saved data (T-316), so a change that would leave a gap in one is refused.
import { type DataValues, pathsInPage, textAt } from '@sitefreq/shared/dataInText'
import { ne } from 'drizzle-orm'
import { z } from 'zod'
import type { Db } from '../../db.js'
import { sitePages } from '../../schemas/page.js'
import { ValidationError } from '../errors.js'
import { pagesInWords } from '../pageNames.js'

const NONE = '[]'
const storedPaths = z.array(z.string())

/** What a save writes of a page beside its content: the paths of the data it uses. */
export const dataPathsValue = (contentJson: string) => ({
	dataPaths: JSON.stringify(pathsInPage(JSON.parse(contentJson))),
})

/** Refuses a change of the data that takes away a value a page shows, naming the pages. A path that has
 * no value now, such as a misspelt one, loses nothing. */
export async function refuseGaps(
	db: Db,
	before: DataValues,
	after: DataValues,
	toDo: string,
): Promise<void> {
	const pages = await db
		.select({ name: sitePages.name, dataPaths: sitePages.dataPaths })
		.from(sitePages)
		.where(ne(sitePages.dataPaths, NONE))
		.orderBy(sitePages.name)
	const pagesByPath = new Map<string, string[]>()
	for (const { name, dataPaths } of pages)
		for (const path of storedPaths.parse(JSON.parse(dataPaths)))
			if (textAt(before, path) !== undefined && textAt(after, path) === undefined)
				pagesByPath.set(path, [...(pagesByPath.get(path) ?? []), name])
	if (pagesByPath.size === 0) return
	const lines = [...pagesByPath].map(
		([path, names]) =>
			`Pages use ${path}: ${pagesInWords(names)}. Take it off them before you ${toDo}.`,
	)
	throw new ValidationError(lines.join('\n'))
}
