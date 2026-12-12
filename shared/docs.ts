// Which docs the site shows: to everyone or only to admins, and which files are /docs pages. One
// rule for the client's build and pages, the API's build and the docs' lint rule.
import { AUTHORS, docReaders } from '@sitefreq/design-system/docs'

/** Whether everyone may read a doc: one of its readers is an author group
 * (docs/README.md, "The design system's docs"). The rest are the maintainers'. */
export const isPublicDoc = (source: string) =>
	docReaders(source).some((reader) => AUTHORS.includes(reader))

/** Whether a file in docs/ is a doc of /docs: any Markdown file but the glossary, which the site
 * has at /glossary. `file` is its path inside docs/. */
export const isSiteDoc = (file: string) => file.endsWith('.md') && file !== 'glossary.md'
