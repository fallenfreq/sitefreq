// How the docs are written (who a doc is for, its title, how a citation names a doc and its
// sections, and the design system's contents), and which docs the site shows: to everyone or only
// to admins, and which files are /docs pages. The docs' checks, their lint rule, the client's
// build and pages and the API's build all read them one way.

/** The author groups a doc may be for (docs/design-system/README.md, "Three actors"). */
export const AUTHORS = ['theme', 'component', 'content']

/** The readers a doc's front matter names (`for: [theme, maintainers]`); none if it has no list. */
export function docReaders(source: string): string[] {
	const frontMatter = source.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? ''
	return (frontMatter.match(/^for:\s*\[(.*)\]$/m)?.[1] ?? '')
		.split(',')
		.map((reader) => reader.trim())
		.filter(Boolean)
}

/** A doc's title, as plain text (its code marks dropped); `file` if it has none. */
export const docTitle = (source: string, file: string) =>
	(source.match(/^# (.+)$/m)?.[1] ?? file).replaceAll('`', '')

/** A citation in flat text (line breaks as spaces): a doc's path, then the sections it names,
 * each quoted (docs/README.md, "Citing a doc"). A path after `/`, `*`, `{` or `<` is part of a
 * URL, a glob or a placeholder (`docs/<topic>.md`), not one. */
export const CITATION = /(?<![\w/<>*{}.-])((?:[\w.-]+\/)*[\w.-]+\.md)\b`?((?:,? "[^"]{1,100}")*)/g

/** A heading's or bold lead's Markdown as its section is named: as it reads, without code marks
 * or links. */
export const sectionName = (markdown: string) =>
	markdown.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '')

/** A section's name without its closing parenthetical, which a citation may leave out. */
export const shortSectionName = (name: string) => name.replace(/\s*\([^)]*\)$/, '')

// A doc's lines outside its fenced code, each with the offset it starts at.
function* proseLines(markdown: string) {
	let fenced = false
	let at = 0
	for (const line of markdown.split('\n')) {
		if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
		if (!fenced) yield { line, at }
		at += line.length + 1
	}
}

const HEADING = /^(#{1,6})\s+(.+?)[\s#]*$/

/** A doc's headings: each one's offset, depth and Markdown, in order. */
export const docHeadings = (markdown: string) =>
	[...proseLines(markdown)].flatMap(({ line, at }) => {
		const found = HEADING.exec(line)
		return found?.[1] && found[2] ? [{ at, depth: found[1].length, markdown: found[2] }] : []
	})

/** What a doc's sections are named by: its headings and the bold leads of its paragraphs and list
 * items, each also without a closing parenthetical. */
export function sectionNames(markdown: string) {
	const names = new Set<string>()
	for (const { line } of proseLines(markdown)) {
		const lead =
			HEADING.exec(line)?.[2]
			?? line.match(
				/^\s*(?:(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)?\*\*([^*]+?)[.:]?\*\*/,
			)?.[1]
		if (lead === undefined) continue
		const name = sectionName(lead)
		names.add(name)
		names.add(shortSectionName(name))
	}
	return names
}

// A path with its `.` and `..` steps walked.
function normalise(path: string) {
	const steps: string[] = []
	for (const step of path.split('/'))
		if (step === '..') steps.pop()
		else if (step !== '.' && step !== '') steps.push(step)
	return steps.join('/')
}

/** The doc a citation's `path` names, as a path from the repo's root: from the root, else from
 * the citing file's folder, else the only doc with that name (docs/README.md, "Citing a doc").
 * `from` and `docs` are paths from the root; undefined when none of `docs` is it. */
export function citedDoc(from: string, path: string, docs: readonly string[]) {
	const found = [path, normalise(from.replace(/[^/]*$/, '') + path)].find((doc) =>
		docs.includes(doc),
	)
	if (found || path.includes('/')) return found
	const named = docs.filter((doc) => doc.split('/').at(-1) === path)
	return named.length === 1 ? named[0] : undefined
}

/** The design system's contents: the part of its Introduction from this heading on. */
export const CONTENTS = 'The Guide'

// Where the Introduction's contents start: their heading's line.
const contentsStart = (introduction: string) =>
	introduction.search(new RegExp(`^## ${CONTENTS}$`, 'm'))

/** The Introduction without its contents, which the site lists apart. */
export function beforeContents(introduction: string) {
	const start = contentsStart(introduction)
	return start === -1 ? introduction : introduction.slice(0, start)
}

/** The Introduction's contents (docs/design-system/README.md, "The Guide" onward), in order: each
 * heading, its depth, and the docs its list names, each by its path as cited and its title. */
export function docsContents(introduction: string) {
	const sections: { heading: string; depth: number; docs: { path: string; title: string }[] }[] =
		[]
	const start = contentsStart(introduction)
	if (start === -1) return sections
	// A list item's wrapped lines joined to it.
	const lines = introduction
		.slice(start)
		.replace(/\n[ \t]+(?=\S)/g, ' ')
		.split('\n')
	for (const line of lines) {
		const heading = line.match(/^(#{2,6})\s+(.+?)\s*$/)
		if (heading?.[1] && heading[2])
			sections.push({ heading: sectionName(heading[2]), depth: heading[1].length, docs: [] })
		const entry = line.match(/^[-*+]\s+`([^`]+\.md)`:\s+(.+?)\.?$/)
		if (entry?.[1] && entry[2])
			sections.at(-1)?.docs.push({ path: entry[1], title: sectionName(entry[2]) })
	}
	return sections
}

/** Whether everyone may read a doc: one of its readers is an author group
 * (docs/README.md, "The design system's docs"). The rest are the maintainers'. */
export const isPublicDoc = (source: string) =>
	docReaders(source).some((reader) => AUTHORS.includes(reader))

/** Whether a file in docs/ is a doc of /docs: any Markdown file but the glossary, which the site
 * has at /glossary. `file` is its path inside docs/. */
export const isSiteDoc = (file: string) => file.endsWith('.md') && file !== 'glossary.md'
