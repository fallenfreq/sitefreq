// The docs' lint rule: in each section a reader can be sent to (a heading's, or a paragraph with a
// bold lead, as citations land on both), the first use of a word the glossary checks links to its
// entry (docs/README.md, "The glossary"). Headings, bold leads, code, and the rule lists and the
// Reference's indexes made from data hold no links, so they're skipped, as are citations (a doc's
// path and the sections it names); a longer word is matched before one inside it ("container
// query" before "container").
import { CITATION } from '@sitefreq/design-system/docs'
import { GLOSSARY } from '@sitefreq/design-system/glossary'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { anchor } from '../test/glossary.mjs'
import { INDEX_KINDS } from '../test/themeDocs.mjs'

const PAGE = fileURLToPath(new URL('../docs/glossary.md', import.meta.url))
const checked = GLOSSARY.filter((term) => term.checked)
const termOf = new Map(
	checked.flatMap((term) => term.forms.map((form) => [form.toLowerCase(), term])),
)
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const FORMS = new RegExp(
	`\\b(?:${[...termOf.keys()]
		.sort((a, b) => b.length - a.length)
		.map(escape)
		.join('|')})\\b`,
	'gi',
)
const GENERATED = new RegExp(`<!-- (begin|end) (?:rule list|(?:${INDEX_KINDS.join('|')}) index)`)

// The line and column of an offset in the page, counted from 1, as the Markdown plugin counts.
function locOf(text, offset) {
	const before = text.slice(0, offset).split('\n')
	return { line: before.length, column: before.at(-1).length + 1 }
}

// Whether a link from the page at `from` goes to the term's entry.
function linksTo(url, from, term) {
	const [path, fragment] = url.split('#')
	return resolve(dirname(from), path) === PAGE && fragment === anchor(term.name)
}

export default {
	meta: {
		type: 'suggestion',
		docs: { description: "A glossary word's first use in each section links to its entry" },
		messages: {
			unlinked:
				'"{{ word }}" is this section\'s first use of a glossary word: link it to its entry, [{{ word }}]({{ href }}).',
		},
		schema: [],
	},
	create(context) {
		let seen = new Set()
		let lead = null
		let skip = 0
		let generated = false
		const links = []
		const href = (term) => `${relative(dirname(context.filename), PAGE)}#${anchor(term.name)}`
		const section = () => {
			seen = new Set()
		}
		return {
			heading() {
				section()
				skip++
			},
			'heading:exit'() {
				skip--
			},
			paragraph(node) {
				if (node.children[0]?.type === 'strong') {
					section()
					lead = node.children[0]
				}
			},
			strong(node) {
				if (node === lead) skip++
			},
			'strong:exit'(node) {
				if (node === lead) skip--
			},
			html(node) {
				const found = node.value.match(GENERATED)
				if (found) generated = found[1] === 'begin'
			},
			link(node) {
				links.push(node.url)
			},
			'link:exit'() {
				links.pop()
			},
			text(node) {
				if (skip || generated) return
				// A line break is a space, as the citation check reads one, so offsets still match.
				const cited = [...node.value.replace(/\n/g, ' ').matchAll(CITATION)].map(
					(found) => [
						found.index,
						found.index + found[0].length,
					],
				)
				for (const match of node.value.matchAll(FORMS)) {
					if (cited.some(([from, to]) => match.index >= from && match.index < to))
						continue
					const term = termOf.get(match[0].toLowerCase())
					if (seen.has(term)) continue
					seen.add(term)
					const url = links.at(-1)
					if (url !== undefined && linksTo(url, context.filename, term)) continue
					const start = node.position.start.offset + match.index
					context.report({
						loc: {
							start: locOf(context.sourceCode.text, start),
							end: locOf(context.sourceCode.text, start + match[0].length),
						},
						messageId: 'unlinked',
						data: { word: match[0], href: href(term) },
					})
				}
			},
		}
	},
}
