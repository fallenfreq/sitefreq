// The glossary page, docs/glossary.md, made from its data (shared/glossary.ts: the spec's words,
// design-system/glossary.ts, and the platform's) by `pnpm docs:lists`: each term a heading, so a
// page can link to it, grouped by kind and in alphabetical order within it, each definition as
// definitionOf gives it.
import GithubSlugger from 'github-slugger'
import { fromCheckout, wrap } from './themeDocs.mjs'

export const GLOSSARY_PAGE = 'docs/glossary.md'
const REGION = /<!-- begin glossary -->\n[\s\S]*?<!-- end glossary -->/
const HEADINGS = {
	spec: "The system's words",
	css: "CSS's words",
	'root-theme': "The root theme's words",
	editor: "The editor's words",
}

export async function loadGlossary(root) {
	const { GLOSSARY, TERM_KINDS, definitionOf } = await fromCheckout(
		root,
		'@sitefreq/shared/glossary',
	)
	return { terms: GLOSSARY, kinds: TERM_KINDS, definitionOf }
}

// The anchor GitHub gives a term's heading, as the page's links and the docs' lint rule name it.
export const anchor = (name) => new GithubSlugger().slug(name)

// What's wrong with the data: a definition its data hasn't, a "see" naming no term, a form two
// terms share, or a checked term with no forms to check.
export function glossaryProblems({ terms, definitionOf }) {
	const problems = []
	const names = new Set(terms.map((term) => term.name))
	const owner = new Map()
	for (const term of terms) {
		if (definitionOf(term) === undefined)
			problems.push(
				`${term.name}: its definition's data has no ${JSON.stringify(term.definition)}`,
			)
		for (const other of term.see ?? [])
			if (!names.has(other)) problems.push(`${term.name}: sees ${other}, which isn't a term`)
		if (term.checked && !term.forms.length)
			problems.push(`${term.name}: checked, with no forms`)
		for (const form of term.forms) {
			const key = form.toLowerCase()
			if (owner.has(key))
				problems.push(`${term.name}: "${form}" is ${owner.get(key)}'s form too`)
			else owner.set(key, term.name)
		}
	}
	return problems
}

// "More:" as a citation the docs' check reads, by its path from the glossary's folder, and a link
// there; or a page outside the docs by its title.
function more(item) {
	if (!('doc' in item)) return `[${item.title}](${item.url})`
	const path = item.doc.replace(/^docs\//, '')
	return `[${path}, "${item.section}"](${path})`
}

function entry(term, definitionOf) {
	const lines = [`### ${term.name}`, '', ...wrap(definitionOf(term), '', '')]
	const after = [
		...(term.more?.length ? [`More: ${term.more.map(more).join('; ')}.`] : []),
		...(term.see?.length
			? [`See also: ${term.see.map((name) => `[${name}](#${anchor(name)})`).join(', ')}.`]
			: []),
	]
	if (after.length) lines.push('', ...wrap(after.join(' '), '', ''))
	return lines.join('\n')
}

function region({ terms, kinds, definitionOf }) {
	const groups = kinds
		.map((kind) => {
			const entries = terms
				.filter((term) => term.kind === kind)
				.sort((a, b) => a.name.localeCompare(b.name))
			if (!entries.length) return ''
			return [
				`## ${HEADINGS[kind]}`,
				...entries.map((term) => entry(term, definitionOf)),
			].join('\n\n')
		})
		.filter(Boolean)
	return `<!-- begin glossary -->\n\n${groups.join('\n\n')}\n\n<!-- end glossary -->`
}

// The page with its entries made again from the data.
export const makeGlossary = (text, glossary) => text.replace(REGION, () => region(glossary))
