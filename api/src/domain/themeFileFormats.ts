// The theme file's formats (T-180's "The format list"): one entry a format, oldest first, each
// with the Sitefreq version it began at, its schema and, but for today's, the step from its form to
// the next one's, as event sourcing's upcasters are. The install's first reading of a file walks
// it, so nothing after asks a file's version, and a format's change adds an entry here.
//
// Which format a file is in and whether it was made before the last change for themes are two
// facts: that change also rises with no change of format (a name taken away, a stricter place, a
// new check), which needs no entry.
//
// Plain code, so an admin's browser runs it too.
import semver from 'semver'
import { z } from 'zod'
import { LAST_CHANGE_FOR_THEMES } from '../version.js'
import { type ThemeFile, madeOnSitefreq, themeFile } from './themeFile.js'

/** A theme file read by its schema: the file in today's form, or what's wrong with it. */
export type ReadThemeFile = { file: ThemeFile } | { issues: z.core.$ZodIssue[] }

/** One format of the theme file. */
export interface ThemeFileFormat {
	/** The Sitefreq version it began at. */
	since: string
	/** A file of this format, brought to today's form. */
	toTodays: (json: unknown) => ReadThemeFile
}

// A format whose own form is `Form`, which the step of the one before must give.
interface FormatOf<Form> extends ThemeFileFormat {
	schema: z.ZodType<Form>
}

/** Today's format: it has no step. */
export const todaysFormat = ({
	since,
	schema,
}: Pick<FormatOf<ThemeFile>, 'since' | 'schema'>): FormatOf<ThemeFile> => ({
	since,
	schema,
	toTodays: (json) => {
		const read = schema.safeParse(json)
		return read.success ? { file: read.data } : { issues: read.error.issues }
	},
})

/** The format before `next`. Its step gives the next one's form, by the types, and what it gives is
 * read by the next one's schema. */
export const formatBefore = <Next, Form>(
	next: FormatOf<Next>,
	{
		since,
		schema,
		toNext,
	}: Pick<FormatOf<Form>, 'since' | 'schema'> & { toNext: (file: Form) => Next },
): FormatOf<Form> => ({
	since,
	schema,
	toTodays: (json) => {
		const read = schema.safeParse(json)
		return read.success ? next.toTodays(toNext(read.data)) : { issues: read.error.issues }
	},
})

type Formats = readonly [ThemeFileFormat, ...ThemeFileFormat[]]

/** The Sitefreq version today's format began at. The release command (`pnpm sitefreq:release`) sets
 * it when the format takes something away, never by hand. */
export const TODAYS_FORMAT_SINCE = '0.9.0'

/** Every format this release reads, oldest first: today's only, until one made before the last
 * change for themes can be installed (T-227), when the files made before get an entry of their own. */
export const THEME_FILE_FORMATS: Formats = [
	todaysFormat({ since: TODAYS_FORMAT_SINCE, schema: themeFile }),
]

/** The Sitefreq version today's format began at. */
export const todaysFormatSince = (formats: Formats = THEME_FILE_FORMATS): string =>
	(formats.at(-1) ?? formats[0]).since

const engines = z.object({ engines: z.object({ sitefreq: z.string() }) })

/** The Sitefreq version a file says it was made on, read before its schema, as a newer file may
 * hold what this release's schema refuses; none when it can't be read, which the schema says. */
export function madeOn(json: unknown): string | undefined {
	const read = engines.safeParse(json)
	return read.success ? madeOnSitefreq(read.data.engines.sitefreq) : undefined
}

/** A file brought to today's form, and the only answer to its age: the version it was made on when
 * that's before the last change for themes. It's read by the newest format begun by the version it
 * was made on: today's when that can't be read, and the oldest when none had begun. */
export function toTodaysThemeFile(
	json: unknown,
	formats: Formats = THEME_FILE_FORMATS,
	lastChange: string = LAST_CHANGE_FOR_THEMES,
): { madeBeforeLastChange?: string; read: ReadThemeFile } {
	const made = madeOn(json)
	const format =
		formats.findLast(({ since }) => made === undefined || semver.lte(since, made)) ?? formats[0]
	return {
		...(made !== undefined && semver.lt(made, lastChange)
			? { madeBeforeLastChange: made }
			: {}),
		read: format.toTodays(json),
	}
}
