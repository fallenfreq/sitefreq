// The platform's own entries of the site's saved data, which its code reads by name: what each takes and
// starts with. A new one is added here, its name with a capital in it, so it never meets one an admin added
// (addedEntries.ts); the type check names the other places that list them, and the Data page and every page's
// copy follow.
import type { Menu } from '@sitefreq/shared/menu'
import { STARTING_SITE_DATA } from '@sitefreq/shared/siteData'
import { isUploadAddress } from '@sitefreq/shared/uploads'
import { z } from 'zod'
import { menu } from './menu.js'

/** The platform's entries, which an admin changes on the Data page: each one's value, by its id. */
export interface SiteData {
	/** The site's title. */
	siteTitle: string
	/** The main menu's links and groups, in order, as SiteNav takes them. */
	mainMenu: Menu
	/** The site's logo: an uploaded picture's address, or null for none. */
	siteLogo: string | null
}
export type SiteDataEntryId = keyof SiteData

type Path = readonly PropertyKey[]

/** How an entry is edited on the Data page. */
export type EditedAs = 'text' | 'json' | 'picture'

export interface Entry<Value> {
	/** Its name on the Data page. */
	label: string
	/** What it's for and how it's written, under its name there. */
	help: string
	/** How it's edited: one line of text, JSON, or a picture (its address, '' for none). */
	editedAs: EditedAs
	takes: z.ZodType<Value>
	/** Its value until one is saved. */
	startsAs: Value
	/** The place in it a refusal is about, in its own words, which starts the sentence. */
	placeOf: (path: Path) => string
}
const isIndex = (step: PropertyKey) => typeof step === 'number'

export const siteDataEntries = {
	siteTitle: {
		label: 'Site title',
		help: "Shown in the browser's tab, in search results, in the footer, and in the header when there's no logo. A header or footer made in the site's code decides for itself.",
		editedAs: 'text',
		takes: z.string({ error: "isn't text" }).trim().min(1, 'is empty'),
		startsAs: STARTING_SITE_DATA.siteTitle,
		placeOf: () => 'The title',
	},
	mainMenu: {
		label: 'Main menu',
		help: 'A list of items. Each has a title and an address, such as { "title": "About", "to": "/about" }, or a title and "children": the list of links it opens. An "icon" is optional. A header made in the site\'s code decides whether it shows this.',
		editedAs: 'json',
		takes: menu,
		startsAs: STARTING_SITE_DATA.mainMenu,
		placeOf: (path) => {
			const [item, link] = path.filter(isIndex).map((index) => Number(index) + 1)
			if (item === undefined) return 'The menu'
			return link === undefined ? `Item ${item}` : `Item ${item}, link ${link}`
		},
	},
	siteLogo: {
		label: 'Logo',
		help: "Shown in the header as its link home, in place of the site title, which screen readers still read. The same picture in light and dark themes. A header made in the site's code decides for itself.",
		editedAs: 'picture',
		// Only a picture the site keeps, which the Pictures page then counts as used (domain/pictures.ts).
		takes: z
			.string({ error: "isn't a picture's address" })
			.refine(isUploadAddress, "isn't an uploaded picture's address")
			.nullable(),
		startsAs: STARTING_SITE_DATA.siteLogo,
		placeOf: () => 'The logo',
	},
} satisfies { [Id in SiteDataEntryId]: Entry<SiteData[Id]> }

export const siteDataEntryId = z.enum({
	siteTitle: 'siteTitle',
	mainMenu: 'mainMenu',
	siteLogo: 'siteLogo',
} satisfies { [Id in SiteDataEntryId]: Id })

/** What an entry doesn't take in a value: where, by the keys that lead there, and what, in words. */
export interface EntryRefusal {
	path: Path
	/** It's the name there that's wrong, not what it holds. */
	isName: boolean
	message: string
}

/** A value as its entry takes it, tidied, or all it doesn't take of it: to the Data page as it's
 * written, and to a save. */
export function takenBy(
	id: SiteDataEntryId,
	value: unknown,
): { value: SiteData[SiteDataEntryId] } | { refusals: EntryRefusal[] } {
	const { takes, placeOf } = siteDataEntries[id]
	const read = takes.safeParse(value)
	if (read.success) return { value: read.data }
	return {
		refusals: read.error.issues.flatMap((issue): EntryRefusal[] => {
			const { path } = issue
			const said = (what: string) => `${placeOf(path)} ${what}.`
			return issue.code === 'unrecognized_keys'
				? issue.keys.map((key) => ({
						path: [...path, key],
						isName: true,
						message: said(`has "${key}", which it doesn't take`),
					}))
				: [{ path, isName: false, message: said(issue.message) }]
		}),
	}
}
