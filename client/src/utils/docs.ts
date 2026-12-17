// How /docs draws a doc: its Markdown as HTML, each section (a heading or a bold lead) with an id,
// and each citation of a doc this reader can open a link to it and to each section it names
// (docs/README.md, "Citing a doc"). Paths in docs/ are without the folder: `design-system/…`.
import {
	beforeContents,
	CITATION,
	citedDoc,
	docTitle,
	sectionName,
	shortSectionName,
} from '@sitefreq/design-system/docs'
import GithubSlugger, { slug } from 'github-slugger'
import { Marked, Renderer, type Token, type Tokens } from 'marked'

/** The design system's Introduction, the entry page of /docs. */
export const INTRODUCTION = 'docs/design-system/README.md'.replace(/^docs\//, '')

/** A doc's address: its path in docs/ without .md, a folder's README at the folder's path; the
 * Introduction at /docs, and the docs' own README, whose folder is /docs, at /docs/README. */
export const routeOf = (file: string) =>
	file === INTRODUCTION
		? '/docs'
		: '/docs/' + file.replace(/\/README\.md$/, '').replace(/\.md$/, '')

/** A doc's title and body, its front matter and title line taken off; the Introduction's body
 * without its contents, which the entry page lists apart. */
export function parseDoc(source: string, file: string) {
	const text = source.replace(/^---\n[\s\S]*?\n---\n/, '')
	const body = text.replace(/^# .+\n/m, '')
	return {
		title: docTitle(text, file),
		body: file === INTRODUCTION ? beforeContents(body) : body,
	}
}

/** A section's id: its name's as GitHub makes a heading's, without a closing parenthetical, which
 * a citation may leave out: "Zitadel" and "Zitadel (the current provider)" both land on it. A doc
 * gives a repeated name the next free one ("-1"), as GitHub does; a citation names the first. */
export const sectionId = (name: string) => slug(shortSectionName(name))

/** What a doc's links depend on: whether this reader can open a doc (by its path in docs/), its
 * title if they can, and every doc a citation could name that the reader knows of, by its path
 * from the repo's root. */
export interface Reader {
	canOpen: (file: string) => boolean
	titleOf: (file: string) => string | undefined
	docs: readonly string[]
}

const isText = (token: Token): token is Tokens.Text => token.type === 'text'
const isCode = (token: Token): token is Tokens.Codespan => token.type === 'codespan'
const isStrong = (token: Token): token is Tokens.Strong => token.type === 'strong'
const isTable = (token: Token): token is Tokens.Table => token.type === 'table'

const textToken = (text: string): Tokens.Text => ({ type: 'text', raw: text, text, escaped: false })
const linkToken = (href: string, tokens: Token[]): Tokens.Link => ({
	type: 'link',
	raw: '',
	href,
	title: null,
	text: '',
	tokens,
})

// A citation's path can be a code span of its own.
const CITED_PATH = /^[\w./-]+\.md$/

// One run of inline tokens with each citation in it linked: its path to the doc, each section it
// names to that section. The run is read as one flat text, line breaks as spaces, as the citation
// check reads it; a part of a citation that crosses from one token into another (a link, a code
// mark) stays plain text.
function linkCitations(tokens: Token[], file: string, reader: Reader): Token[] {
	let flat = ''
	const starts: number[] = []
	for (const token of tokens) {
		starts.push(flat.length)
		if (isText(token) && !token.tokens) {
			// Drawn the same: a line break in a paragraph is a space.
			token.text = token.text.replace(/[ \t]*\n[ \t]*/g, ' ')
			flat += token.text
		} else if (isCode(token) && CITED_PATH.test(token.text)) flat += `\`${token.text}\``
		else flat += '\0'
	}
	starts.push(flat.length)
	const links: { start: number; end: number; href: string }[] = []
	for (const found of flat.matchAll(CITATION)) {
		const [whole, path = '', quoted = ''] = found
		const doc = citedDoc('docs/' + file, path, reader.docs)
		if (!doc?.startsWith('docs/')) continue
		const href = '/' + doc
		const title = reader.titleOf(doc.replace(/^docs\//, ''))
		links.push({ start: found.index, end: found.index + path.length, href })
		const from = found.index + whole.length - quoted.length
		for (const name of quoted.matchAll(/"([^"]+)"/g)) {
			const start = from + name.index + 1
			const text = name[1] ?? ''
			// A section named by the doc's title is the doc, whose title heads the page.
			const to = text === title ? href : `${href}#${sectionId(text)}`
			links.push({ start, end: start + text.length, href: to })
		}
	}
	if (!links.length) return tokens
	return tokens.flatMap((token, i): Token[] => {
		const start = starts[i] ?? 0
		const end = starts[i + 1] ?? start
		const inside = links.filter((link) => link.start >= start && link.end <= end)
		if (isCode(token)) return inside[0] ? [linkToken(inside[0].href, [token])] : [token]
		if (!isText(token) || token.tokens || !inside.length) return [token]
		const parts: Token[] = []
		let at = start
		for (const link of inside) {
			if (link.start > at) parts.push(textToken(flat.slice(at, link.start)))
			parts.push(linkToken(link.href, [textToken(flat.slice(link.start, link.end))]))
			at = link.end
		}
		if (end > at) parts.push(textToken(flat.slice(at, end)))
		return parts
	})
}

// A paragraph's or list item's bold lead's name, if it opens with one.
function leadName(tokens: Token[] | undefined) {
	const lead = tokens?.[0]
	return lead && isStrong(lead) ? sectionName(lead.text.replace(/[.:]$/, '')) : undefined
}

// Where a link in `file` goes: a doc this reader can open, or the glossary, stays on the site;
// anything else isn't linked.
function hrefOf(target: string, file: string, reader: Reader): string | undefined {
	if (/^[a-z]+:|^#/.test(target)) return target
	const url = new URL(target, `https://repo/docs/${file}`)
	if (!url.pathname.startsWith('/docs/')) return undefined
	const inDocs = url.pathname.replace(/^\/docs\//, '')
	if (inDocs === 'glossary.md') return '/glossary' + url.hash
	const found = [inDocs, `${inDocs.replace(/\/$/, '')}/README.md`].find(reader.canOpen)
	return found && routeOf(found) + url.hash
}

/** A doc's body as HTML, for this reader. */
export function renderDoc(file: string, body: string, reader: Reader) {
	const ids = new GithubSlugger()
	const idOf = (name: string | undefined) =>
		name === undefined ? '' : ` id="${ids.slug(shortSectionName(name))}"`
	const marked = new Marked({
		// Marked's own walk: each run of inline tokens, and each table cell's, gets its links.
		walkTokens(token) {
			if ('tokens' in token && token.tokens && token.type !== 'link')
				token.tokens = linkCitations(token.tokens, file, reader)
			if (isTable(token))
				for (const cell of [...token.header, ...token.rows.flat()])
					cell.tokens = linkCitations(cell.tokens, file, reader)
		},
		renderer: {
			heading({ tokens, depth, text }) {
				const level = Math.min(depth, 3)
				return `<h${depth}${idOf(sectionName(text))} class="sf-heading-${level}">${this.parser.parseInline(tokens)}</h${depth}>\n`
			},
			paragraph({ tokens }) {
				return `<p${idOf(leadName(tokens))}>${this.parser.parseInline(tokens)}</p>\n`
			},
			listitem(item) {
				// Its id before its nested items', in the order they're read.
				const first = item.tokens[0]
				const id = idOf(first && 'tokens' in first ? leadName(first.tokens) : undefined)
				const html = Renderer.prototype.listitem.call(this, item)
				return html.replace(/^<li>/, `<li${id}>`)
			},
			link({ href, tokens }) {
				const text = this.parser.parseInline(tokens)
				const to = hrefOf(href, file, reader)
				return to === undefined ? text : `<a class="sf" href="${to}">${text}</a>`
			},
			// Inline code, a table and its parts wear the theme's look; a code block's code is
			// part of the block's own look, so Marked's stays as it is.
			codespan(token) {
				return Renderer.prototype.codespan
					.call(this, token)
					.replace(/^<code>/, '<code class="sf">')
			},
			table(token) {
				return Renderer.prototype.table
					.call(this, token)
					.replace(/^<table>\n<thead>/, '<table class="sf">\n<thead class="sf">')
					.replace(/<\/thead>\n<tbody>/, '</thead>\n<tbody class="sf">')
			},
			tablerow(row) {
				return Renderer.prototype.tablerow
					.call(this, row)
					.replace(/^<tr>/, '<tr class="sf">')
			},
			tablecell(cell) {
				return Renderer.prototype.tablecell
					.call(this, cell)
					.replace(/^<(th|td)/, '<$1 class="sf"')
			},
		},
	})
	return marked.parse(body, { async: false })
}
