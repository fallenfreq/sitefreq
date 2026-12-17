// How /docs draws a doc's citations and sections (src/utils/docs.ts). From client/: pnpm test
import { INTRODUCTION, parseDoc, renderDoc, routeOf, sectionId } from '#/utils/docs'
import { docsContents } from '@sitefreq/design-system/docs'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

// Paths in docs/, written from the repo's root so the citation check finds them.
const inDocs = (path) => path.replace(/^docs\//, '')
const PAGE = inDocs('docs/design-system/essentials/side-margins.md')
const PUBLIC = [
	'docs/design-system/README.md',
	'docs/design-system/essentials/layout.md',
	'docs/design-system/essentials/side-margins.md',
	'docs/design-system/themes/README.md',
].map(inDocs)
const reader = (open = PUBLIC) => ({
	canOpen: (file) => open.includes(file),
	titleOf: (file) => (open.includes(file) ? TITLES[file] : undefined),
	docs: ['README.md', 'docs/glossary.md', ...open.map((file) => 'docs/' + file)],
})
const TITLES = { [inDocs('docs/design-system/essentials/layout.md')]: 'Layout' }
// Quotes as they read: Marked writes them as &quot;.
const draw = (markdown, open) => renderDoc(PAGE, markdown, reader(open)).replaceAll('&quot;', '"')

test("a citation links its doc and each section it names, as it's written", () => {
	assert.equal(
		draw(`Arrangements (layout.md, "Layout primitives", "One
arrangement per box").`),
		'<p>Arrangements (<a class="sf" href="/docs/design-system/essentials/layout">layout.md</a>, '
			+ '"<a class="sf" href="/docs/design-system/essentials/layout#layout-primitives">Layout primitives</a>", '
			+ '"<a class="sf" href="/docs/design-system/essentials/layout#one-arrangement-per-box">One arrangement per box</a>").</p>\n',
	)
	assert.equal(
		draw('See `docs/design-system/themes/README.md`, "High contrast".'),
		'<p>See <a class="sf" href="/docs/design-system/themes"><code class="sf">docs/design-system/themes/README.md</code></a>, '
			+ '"<a class="sf" href="/docs/design-system/themes#high-contrast">High contrast</a>".</p>\n',
	)
})

test('the Introduction is the entry page, and the glossary its own', () => {
	assert.match(
		draw('(docs/design-system/README.md, "Three actors")'),
		/href="\/docs#three-actors"/,
	)
	assert.match(draw('`docs/glossary.md`'), /<a class="sf" href="\/glossary"><code/)
})

test("a section named by the doc's title is the doc, whose title heads the page", () => {
	assert.match(
		draw('(layout.md, "Layout")'),
		/"<a class="sf" href="\/docs\/design-system\/essentials\/layout">Layout</,
	)
})

test("a doc this reader can't open, or that isn't in docs/, stays plain text", () => {
	const plain = '<p>(how-its-built.md, "Scroll areas"), docs/auth.md, client/README.md</p>\n'
	assert.equal(draw('(how-its-built.md, "Scroll areas"), docs/auth.md, client/README.md'), plain)
	// A bare README.md is the repo root's, not the citing page's folder's (here the Introduction).
	assert.doesNotMatch(
		renderDoc(
			inDocs('docs/design-system/changing-the-vocabulary.md'),
			'README.md, "Checks"',
			reader(),
		),
		/<a/,
	)
	assert.doesNotMatch(draw('layout.md', [PAGE]), /<a/)
})

test('code blocks are left as they are', () => {
	assert.doesNotMatch(draw('```css\n/* layout.md, "Layout primitives" */\n```'), /<a/)
})

// A code block's code is the block's own look (pre.sf code), so it doesn't wear sf.
test("inline code, a link and a table wear the theme's look; a code block's code doesn't", () => {
	assert.equal(draw('`a`'), '<p><code class="sf">a</code></p>\n')
	assert.equal(draw('[a](#b)'), '<p><a class="sf" href="#b">a</a></p>\n')
	assert.match(draw('```\nx\n```'), /<pre><code>x/)
	assert.equal(
		draw('| a | b |\n| :- | - |\n| `c` | d |'),
		'<table class="sf">\n<thead class="sf">\n<tr class="sf">\n<th class="sf" align="left">a</th>\n'
			+ '<th class="sf">b</th>\n</tr>\n</thead>\n<tbody class="sf"><tr class="sf">\n'
			+ '<td class="sf" align="left"><code class="sf">c</code></td>\n<td class="sf">d</td>\n'
			+ '</tr>\n</tbody></table>\n',
	)
})

test('a heading and a bold lead carry their section id, the closing parenthetical left out', () => {
	assert.match(draw('## Zitadel (the `current` provider)'), /<h2 id="zitadel" /)
	assert.match(draw('**Bundles**: text'), /<p id="bundles">/)
	assert.match(
		draw('- **Theme author.** text\n- plain'),
		/<li id="theme-author">[\s\S]*<li>plain/,
	)
})

test('a name a doc repeats gets the next free id, and a citation names the first', () => {
	assert.match(
		draw('## Text styles\n\n**Text styles**: text'),
		/id="text-styles"[\s\S]*id="text-styles-1"/,
	)
})

// Every doc drawn as the site draws it for an admin (the entry page with its contents' headings):
// each link to a section of a doc lands on that section.
test('every section a doc links to is on its page', () => {
	const DOCS = new URL('../../docs/', import.meta.url)
	const files = readdirSync(DOCS, { recursive: true, encoding: 'utf8' })
		.map((file) => file.split('\\').join('/'))
		.filter((file) => file.endsWith('.md') && file !== 'glossary.md')
	const sources = new Map(files.map((file) => [file, readFileSync(new URL(file, DOCS), 'utf8')]))
	const all = {
		canOpen: (file) => files.includes(file),
		titleOf: (file) => sources.has(file) && parseDoc(sources.get(file), file).title,
		docs: [
			...readdirSync(new URL('../../', import.meta.url)).filter((file) =>
				file.endsWith('.md'),
			),
			'docs/glossary.md',
			...files.map((file) => 'docs/' + file),
		],
	}
	const pages = new Map(
		files.map((file) => {
			const html = renderDoc(file, parseDoc(sources.get(file), file).body, all)
			const contents = file === INTRODUCTION ? docsContents(sources.get(file)) : []
			const headings = contents.map(({ heading }) => ` id="${sectionId(heading)}"`).join('')
			return [routeOf(file), html + headings]
		}),
	)
	const missing = []
	for (const [route, html] of pages)
		for (const [, to, id] of html.matchAll(/href="(\/docs[^"#]*)#([^"]+)"/g))
			if (!pages.get(to)?.includes(` id="${id}"`)) missing.push(`${route}: ${to}#${id}`)
	assert.deepEqual(missing, [])
	assert.ok(pages.size > 20)
})
