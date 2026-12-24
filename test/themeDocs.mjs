// The design system's pages: each says its kind and its readers, what doesn't belong on a page of
// its kind is counted, so it can only go down (docs/README.md, "The design system's docs"), and its
// class, token, rule and name lists are as the spec's data makes them. The tests check every page;
// the Claude hook checks the page just edited (.claude/hooks/).
import {
	citedDoc,
	CONTENTS,
	docHeadings,
	docsContents,
	sectionName,
} from '@sitefreq/design-system/docs'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'

export const INTRODUCTION = 'docs/design-system/README.md'
export const KINDS = ['spec', 'root-theme', 'app', 'built', 'open-work', 'references']
export const READERS = ['theme', 'component', 'content', 'maintainers']

// Sitefreq's own pages these checks hold, outside the design system's folder.
const APP_PAGES = ['docs/editor.md', 'docs/themes.md']

// Whether a path, from the repo's root, is a page these checks hold.
export const isPage = (path) =>
	(path.startsWith('docs/design-system/') && path.endsWith('.md')) || APP_PAGES.includes(path)

export function pages(root) {
	const folder = join(root, 'docs/design-system')
	const found = readdirSync(folder, { recursive: true, encoding: 'utf8' })
		.filter((file) => file.endsWith('.md'))
		.map((file) => relative(root, join(folder, file)))
	return [...found, ...APP_PAGES].sort()
}

// Every Markdown file in the checkout, tracked or not but ignored, from its root: the docs a
// citation may name, so a doc is cited by its name alone only where none of these shares it.
export const markdownFiles = (root) =>
	execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
		cwd: root,
		encoding: 'utf8',
	})
		.split('\n')
		.filter((file) => file.endsWith('.md') && existsSync(join(root, file)))

// The front matter's kind and readers, or what's wrong with it. Only `kind:` and `for:`.
export function frontMatter(text) {
	const block = /^---\n([\s\S]*?)\n---\n/.exec(text)
	if (!block) return { problems: ['no front matter: start with ---, kind: and for:, then ---'] }
	const problems = []
	const fields = {}
	for (const line of block[1].split('\n')) {
		const field = /^(\w+): (.+)$/.exec(line)
		if (!field || !['kind', 'for'].includes(field[1]))
			problems.push(`front matter line "${line}"`)
		else fields[field[1]] = field[2]
	}
	const kind = fields.kind
	if (!KINDS.includes(kind)) problems.push(`kind: "${kind ?? ''}" is none of ${KINDS.join(', ')}`)
	const list = /^\[(.*)\]$/.exec(fields.for ?? '')
	const readers = list ? list[1].split(',').map((reader) => reader.trim()) : []
	if (!readers.length || readers.some((reader) => !READERS.includes(reader)))
		problems.push(`for: a list of ${READERS.join(', ')}, as [theme, component]`)
	return { kind, readers, problems }
}

// What doesn't belong, by kind. History goes to commits whatever the kind. A spec page names no
// code file, and no `--sfx-` part but the three the app's own code reads from any root theme;
// `--sfx-*`, the prefix itself, is no part.
const PATTERNS = {
	dates: { kinds: KINDS, find: /\b20\d\d-\d\d-\d\d\b/g, why: 'a date: history goes to commits' },
	owner: { kinds: KINDS, find: /\(owner\b/g, why: '"(owner": who decided goes to commits' },
	files: {
		kinds: ['spec'],
		find: /\b[\w.-]+\.(?:ts|vue)\b/g,
		why: "a code file's name: which file does it is how-its-built.md's",
	},
	sfx: {
		kinds: ['spec'],
		find: /--sfx-(?!line-width\b|line-gap\b|ring-alpha\b|\*)[\w-]+/g,
		why: "an --sfx- part the app doesn't read: the root theme's (root-theme/) or the fixed CSS's",
	},
}

// How many of each a page may keep: none on every page (docs/README.md, "A clean page"). Above
// fails; below fails until the number here is lowered, so a fall can't be taken back.
export const COUNTS = {}

export function count(text, kind) {
	const counts = {}
	for (const [name, { kinds, find }] of Object.entries(PATTERNS))
		if (kinds.includes(kind)) counts[name] = text.match(find)?.length ?? 0
	return counts
}

// A package's export (`@sitefreq/<folder>/<path>`) from the checkout at `root`, found through the
// package's own package.json, so a worktree, which sits inside the main checkout, never falls back
// to the main checkout's packages.
export function fromCheckout(root, specifier) {
	const folder = specifier.split('/')[1]
	const file = createRequire(join(root, folder, 'package.json')).resolve(specifier)
	return import(pathToFileURL(file).href)
}

// The spec's data from the checkout a page is in, so a page in a worktree is checked against its
// own: the classes and their meanings (design-system/vocabulary.ts), the tokens and the pair
// properties their classes set (design-system/tokens.ts), the validator's rules, and the lists of
// names, each array of strings design-system/layouts.ts or design-system/elements.ts exports, and our
// root and dark themes' parts and token values, from their theme files, each value as the stylesheet
// writes it (the API's build, api/dist, which `pnpm dev` keeps built). The rules need the checkout's
// packages.
export async function loadSpec(root) {
	const load = (specifier) => fromCheckout(root, specifier)
	const [
		{ VOCABULARY },
		{ TOKEN_LIST, TOKENS_IN_FULL, MADE_CLASSES, PAIR_PROPERTIES, TOKEN_DEFAULTS },
		{ writeToken },
		{ COLLAPSE_THRESHOLDS },
		layouts,
		elements,
		{ RULES: rules },
	] = await Promise.all([
		load('@sitefreq/design-system/vocabulary'),
		load('@sitefreq/design-system/tokens'),
		load('@sitefreq/api/themeTokensCss').catch((cause) => {
			throw new Error("The API's build can't load: run pnpm build:api in this checkout", {
				cause,
			})
		}),
		load('@sitefreq/api/collapseThresholdDefaults'),
		load('@sitefreq/design-system/layouts'),
		load('@sitefreq/design-system/elements'),
		load('@sitefreq/design-system/validator/rules').catch((cause) => {
			throw new Error(`${RULES} can't load: run pnpm install in this checkout`, { cause })
		}),
	])
	const lists = Object.entries({ ...layouts, ...elements })
		.filter(
			([, items]) => Array.isArray(items) && items.every((item) => typeof item === 'string'),
		)
		.map(([name, items]) => ({ name, items }))
	const themeFile = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'))
	const rootTheme = themeFile(ROOT_THEME)
	const tokenValues = (file) =>
		Object.fromEntries(
			Object.entries(file.tokens ?? {}).flatMap(
				([name, { value }]) => writeToken(name, value).declarations,
			),
		)
	const parts = Object.entries(rootTheme.parts ?? {}).map(([name, part]) => ({
		name,
		description: part.note ?? part.label,
		passesDown: part.passesDown === true,
	}))
	return {
		classes: VOCABULARY,
		tokens: TOKEN_LIST,
		// Each token in full, with its default as the stylesheet writes it, where it has one.
		tokensInFull: TOKENS_IN_FULL.map((token) => {
			const given = TOKEN_DEFAULTS[token.name]
			return given === undefined
				? token
				: {
						...token,
						default: Object.fromEntries(writeToken(token.name, given).declarations)[
							token.name
						],
					}
		}),
		madeClasses: MADE_CLASSES,
		pairProperties: PAIR_PROPERTIES,
		values: { light: tokenValues(rootTheme), dark: tokenValues(themeFile(DARK_THEME)) },
		breakpoints: COLLAPSE_THRESHOLDS,
		rules,
		lists,
		parts,
	}
}

// A page's lists are made from the data by `pnpm docs:lists`. A list sits between
// `<!-- begin class list: <names> -->` and `<!-- end class list -->`, or the same for a token or
// rule list; the names say which and in what order. A range is named as `--sf-text-*`. A name list
// (`<!-- begin name list: COLLAPSE_HOSTS -->`) names an array design-system/layouts.ts or
// design-system/elements.ts exports instead, and runs its names on in a paragraph of their own. A
// part list (`<!-- begin part list: fill-color -->`) names our root theme's parts, from its file.
const ROOT_THEME = 'api/themes/root.json'
const DARK_THEME = 'api/themes/dark.json'
const RULES = 'design-system/validator/rules/'
const NAME_LISTS = 'design-system/layouts.ts or design-system/elements.ts'
const LISTS = {
	class: { of: (spec) => spec.classes, file: 'design-system/vocabulary.ts', make: list },
	token: { of: (spec) => spec.tokens, file: 'design-system/tokens.ts', make: list },
	rule: { of: (spec) => spec.rules, file: RULES, make: bullets },
	name: { of: (spec) => spec.lists, file: NAME_LISTS, make: inline },
	part: { of: (spec) => spec.parts, file: ROOT_THEME, make: partList },
}
const LIST =
	/<!-- begin (class|token|rule|name|part) list: ([^>]*?) -->\n([\s\S]*?)<!-- end \1 list -->/g
const WIDTH = 100
// What a list and an index say of a deprecated class or token.
const DEPRECATED = 'deprecated: a later release removes it'

// Words filling lines of at most WIDTH characters, each starting with `lead` (the first with
// `first`, the same length).
export function wrap(words, first, lead) {
	const lines = []
	let line = first
	for (const word of words.split(' ')) {
		if (line.length > lead.length && line.length + 1 + word.length > WIDTH) {
			lines.push(line)
			line = lead
		}
		line += (line.length > lead.length ? ' ' : '') + word
	}
	return [...lines, line]
}

// One entry a line or more: its name, then its meaning in a column, wrapped, and below it its
// examples, a range's steps and the classes a token makes, and whether it, or which of a range's
// steps, is deprecated.
function list(names, entries) {
	const column = Math.max(...names.map((name) => name.length)) + 3
	const lead = ' '.repeat(column)
	const lines = names.flatMap((name) => {
		const { description, examples, steps, deprecatedSteps, classes, deprecated } = entries.find(
			(entry) => entry.name === name,
		)
		const more = (label, items) =>
			items?.length ? wrap(items.join(', '), lead + label, lead) : []
		return [
			...wrap(description, name.padEnd(column), lead),
			...more('e.g.', examples),
			...more('steps:', steps),
			...more('classes:', classes),
			...(deprecated ? [`${lead}${DEPRECATED}`] : []),
			...more('deprecated steps:', deprecatedSteps),
		]
	})
	return ['```text', ...lines, '```'].join('\n')
}

// One part a line or more, as `list` writes a class: its name in the theme file, then its note in a
// column, wrapped, and below it whether boxes inside take it on.
function partList(names, entries) {
	const column = Math.max(...names.map((name) => name.length)) + 3
	const lead = ' '.repeat(column)
	const lines = names.flatMap((name) => {
		const { description, passesDown } = entries.find((entry) => entry.name === name)
		return [
			...wrap(description, name.padEnd(column), lead),
			...(passesDown ? [`${lead}passes down to the boxes inside`] : []),
		]
	})
	return ['```text', ...lines, '```'].join('\n')
}

// A rule a bullet: its name as a bold lead, "(a suggestion)" for a suggestion, then its
// description, as eslint-doc-generator lists rules; a bold lead, so a citation can name the rule.
// One line, never wrapped: a wrapped line starting `+ ` or `- ` is a new list to prettier.
function bullets(names, entries) {
	return names
		.map((name) => {
			const { type, description } = entries.find((entry) => entry.name === name)
			const suggestion = type === 'suggestion' ? ' (a suggestion)' : ''
			return `- **\`${name}\`**${suggestion}: ${description}`
		})
		.join('\n')
}

// An array's names in code marks, comma-separated and wrapped, with nothing after: the page's own
// words lead in to them.
function inline(arrays, entries) {
	const names = arrays.flatMap((array) => entries.find((entry) => entry.name === array).items)
	return wrap(names.map((name) => `\`${name}\``).join(', '), '', '').join('\n')
}

// Our root theme's values (`<!-- begin token values -->` to `<!-- end token values -->`): every
// token in full, in the spec's order, its value in light, and in dark where our dark theme changes
// it. A value from another token is shown as written, `var(--sf-primary-4)`, as it moves with it.
const VALUES = /<!-- begin token values -->\n[\s\S]*?<!-- end token values -->/g

function values(spec) {
	const rows = [
		['Token', 'Light', 'Dark, where it differs'],
		// A token our root theme doesn't set shows the spec's default, which it takes.
		...spec.tokensInFull.map(({ name, default: given }) => [
			name,
			spec.values.light[name] ?? (given === undefined ? '' : `${given} (the spec's default)`),
			spec.values.dark[name] ?? '',
		]),
	]
	const widths = [0, 1].map((column) => Math.max(...rows.map((row) => row[column].length)) + 3)
	const lines = rows.map(([name, light, dark]) =>
		(name.padEnd(widths[0]) + (dark ? light.padEnd(widths[1]) + dark : light)).trimEnd(),
	)
	return `<!-- begin token values -->\n\n${['```text', ...lines, '```'].join('\n')}\n\n<!-- end token values -->`
}

// The breakpoints' default widths (`<!-- begin breakpoint widths -->` to
// `<!-- end breakpoint widths -->`): each name and its width.
const WIDTHS = /<!-- begin breakpoint widths -->\n[\s\S]*?<!-- end breakpoint widths -->/g

function widths(spec) {
	const lines = spec.breakpoints.map(({ name, value }) => `${name.padEnd(5)}${value}`)
	return `<!-- begin breakpoint widths -->\n\n${['```text', ...lines, '```'].join('\n')}\n\n<!-- end breakpoint widths -->`
}

// The page with each of its lists made again from the data, or the names that aren't in it, each
// with its list's kind.
export function makeLists(text, spec) {
	const unknown = []
	const made = text
		.replace(VALUES, () => values(spec))
		.replace(WIDTHS, () => widths(spec))
		.replace(LIST, (whole, kind, names) => {
			const entries = LISTS[kind].of(spec)
			const missing = names
				.split(' ')
				.filter((name) => !entries.some((entry) => entry.name === name))
			unknown.push(...missing.map((name) => ({ kind, name })))
			if (missing.length) return whole
			return `<!-- begin ${kind} list: ${names} -->\n\n${LISTS[kind].make(names.split(' '), entries)}\n\n<!-- end ${kind} list -->`
		})
	return { made, unknown }
}

// The names in each of a page's lists of a kind (`class`, `token`, `rule`, `name`, `part`).
export const listed = (text, kind) =>
	[...text.matchAll(LIST)]
		.filter((found) => found[1] === kind)
		.map((found) => found[2].split(' '))

// The Reference's indexes, made from every page's lists, so the per-page hook leaves them to the
// tests: every name in full, as a reader searches for it. A `class index` has a line for each
// class, a `made class index` one for each class the tokens make, with what it sets and its token,
// a `token index` one for each token, each step of a range its own; each line cites the page, and
// the section, whose list holds the name (or its range). Between `<!-- begin class index -->` and
// `<!-- end class index -->`, or the same for the others; one line each, as a rule's bullet.
export const INDEX_KINDS = ['class', 'made class', 'token']
const INDEX = new RegExp(
	`<!-- begin (${INDEX_KINDS.join('|')}) index -->\\n[\\s\\S]*?<!-- end \\1 index -->`,
	'g',
)

// The kinds of a page's indexes, in order.
export const indexes = (text) => [...text.matchAll(INDEX)].map((found) => found[1])

// Where each name is listed, by kind: its page, from the repo's root, and the section (the
// nearest `##` or deeper heading) its list is under, if any. `texts` maps each page to its text.
export function listPlaces(texts) {
	const places = { class: new Map(), token: new Map() }
	for (const [page, text] of texts) {
		const headings = docHeadings(text).filter(({ depth }) => depth > 1)
		for (const found of text.matchAll(LIST)) {
			const heading = headings.findLast(({ at }) => at < found.index)
			const section = heading && sectionName(heading.markdown)
			for (const name of found[2].split(' ')) places[found[1]]?.set(name, { page, section })
		}
	}
	return places
}

// The Guide's pages, from the repo's root: those its Introduction's contents list under "The
// Guide" (design-system/docs.ts, `docsContents`).
export function guidePages(introductionText, docs) {
	let top = ''
	return docsContents(introductionText).flatMap(({ heading, depth, docs: listed }) => {
		if (depth === 2) top = heading
		return depth === 3 && top === CONTENTS
			? listed.map(({ path }) => citedDoc(INTRODUCTION, path, docs)).filter(Boolean)
			: []
	})
}

// A citation of a list's place from `page`: the doc by its name where only one doc has it, else
// by its path from the root (docs/README.md, "Citing a doc"), then its section.
function cite({ page, section }, docs) {
	const name = page.split('/').at(-1)
	const path = docs.filter((doc) => doc.split('/').at(-1) === name).length === 1 ? name : page
	return section ? `${path}, "${section}"` : path
}

// A page with each of its indexes made again from the data and `places` (listPlaces), or the
// names no list holds. `docs` is every doc, from the root, for citations.
export function makeIndexes(text, spec, places, docs) {
	const missing = []
	const place = (kind, name) => {
		const found = places[kind].get(name)
		if (!found) missing.push({ kind, name })
		return found && ` (${cite(found, docs)})`
	}
	// A meaning is plain text (design-system/vocabulary.ts), so what Markdown reads is escaped.
	const plain = (text) => text.replace(/[\\`*_[\]<>&]/g, '\\$&')
	// What's said of a name after it, in one pair of brackets.
	const notes = (...said) => {
		const given = said.filter(Boolean)
		return given.length ? ` (${given.join(', ')})` : ''
	}
	const marked = (deprecated) => notes(deprecated && DEPRECATED)
	const LINES = {
		class: () =>
			spec.classes.map(
				({ name, description, deprecated }) =>
					`- **\`${name}\`**${marked(deprecated)}: ${plain(description)}${place('class', name)}`,
			),
		'made class': () =>
			spec.madeClasses.map(
				({ name, words, token, listedAs, deprecated }) =>
					`- **\`${name}\`**${marked(deprecated)}: ${words}, from \`${token}\`${place('token', listedAs)}`,
			),
		token: () =>
			spec.tokensInFull.map(
				({ name, listedAs, description, step, default: value, deprecated }) =>
					`- **\`${name}\`**${notes(step && `step ${step}`, deprecated && DEPRECATED)}: ${plain(description)}${value === undefined ? '' : `. Default: \`${value}\``}${place('token', listedAs)}`,
			),
	}
	const made = text.replace(INDEX, (_whole, kind) => {
		const lines = LINES[kind]()
		return `<!-- begin ${kind} index -->\n\n${lines.join('\n')}\n\n<!-- end ${kind} index -->`
	})
	return { made: missing.length ? text : made, missing }
}

// What doesn't belong in a list: a name that isn't in the data.
export const notInData = ({ kind, name }) =>
	`a ${kind} list names ${name}, which ${LISTS[kind].file} hasn't`

// What's wrong with one page, from the repo's root, against the spec's data.
export function checkPage(path, text, spec) {
	const { kind, problems } = frontMatter(text)
	if (problems.length) return problems.map((problem) => `${path}: ${problem}`)
	const kept = COUNTS[path] ?? {}
	const out = []
	const { made, unknown } = makeLists(text, spec)
	for (const entry of unknown) out.push(`${path}: ${notInData(entry)}`)
	if (!unknown.length && made !== text)
		out.push(`${path}: a list isn't as the data makes it: run pnpm docs:lists`)
	for (const [name, found] of Object.entries(count(text, kind))) {
		const allowed = kept[name] ?? 0
		if (found > allowed)
			out.push(`${path}: ${found} of ${PATTERNS[name].why}, more than the ${allowed} kept`)
		if (found < allowed)
			out.push(`${path}: ${name} fell to ${found}: lower its count in test/themeDocs.mjs`)
	}
	return out
}
