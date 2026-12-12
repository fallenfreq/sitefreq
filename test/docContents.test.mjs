// From the root: node --test 'test/*.test.mjs'
import {
	citedDoc,
	CONTENTS,
	docsContents,
	docTitle,
	sectionName,
} from '@sitefreq/design-system/docs'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const FOLDER = 'docs/design-system/'
const INTRODUCTION = FOLDER + 'README.md'

const docs = readdirSync(ROOT + 'docs', { recursive: true, encoding: 'utf8' })
	.filter((file) => file.endsWith('.md'))
	.map((file) => 'docs/' + file.split('\\').join('/'))
const sections = docsContents(readFileSync(ROOT + INTRODUCTION, 'utf8')).map((section) => ({
	...section,
	docs: section.docs.map(({ path, title }) => ({
		path,
		title,
		doc: citedDoc(INTRODUCTION, path, docs),
	})),
}))
const listed = sections.flatMap((section) => section.docs)

// The site's /docs lists the design system's pages in this order (client/src/views/DocsView.vue).
test("the Introduction's contents list every design system page once", () => {
	assert.deepEqual(
		listed.filter(({ doc }) => !doc).map(({ path }) => path),
		[],
		"a page listed that isn't a doc",
	)
	const pages = docs.filter((doc) => doc.startsWith(FOLDER) && doc !== INTRODUCTION)
	assert.deepEqual(
		pages.filter((page) => listed.filter(({ doc }) => doc === page).length !== 1),
		[],
		'a page listed none or twice',
	)
})

test('each page is listed by its title', () => {
	assert.deepEqual(
		listed
			.filter(({ doc }) => doc)
			.flatMap(({ doc, title }) => {
				const own = sectionName(docTitle(readFileSync(ROOT + doc, 'utf8'), doc))
				return own === title ? [] : [`${doc}: listed as "${title}", titled "${own}"`]
			}),
		[],
	)
})

// Each folder's section, and whether it's a part of the Guide (a "###" under "The Guide", in its
// Previous and Next) or a section of its own after it. A page outside a folder by its name.
const HOMES = {
	essentials: ['Essentials', 'guide'],
	components: ['Components', 'guide'],
	themes: ['Themes', 'guide'],
	'changing-the-vocabulary.md': ['Changing the vocabulary', 'guide'],
	reference: ['Reference', 'after'],
	maintainers: ['For maintainers', 'after'],
}

test("each design system page is in its folder's section", () => {
	const wrong = []
	let top = ''
	for (const { heading, depth, docs: listed } of sections) {
		if (depth === 2) top = heading
		const place = depth === 3 && top === CONTENTS ? 'guide' : depth === 2 ? 'after' : 'other'
		for (const { doc } of listed) {
			if (!doc?.startsWith(FOLDER)) continue
			const folder = doc.slice(FOLDER.length).split('/')[0]
			const [home, where] = HOMES[folder] ?? []
			if (home !== heading || where !== place) wrong.push(`${doc}: in ${heading} (${place})`)
		}
	}
	assert.deepEqual(wrong, [])
	assert.deepEqual(
		Object.keys(HOMES).filter(
			(folder) => !listed.some(({ doc }) => doc?.startsWith(FOLDER + folder)),
		),
		[],
		'a home for a folder with no pages',
	)
})
