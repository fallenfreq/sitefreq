// From api/: pnpm test, which builds dist/ first. A public page's head (T-279): its title, canonical
// address and Open Graph tags, made the same by the server and the app.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { publicPageHead } from '../dist/routes/publicPageHead.js'
import { publicPageAddresses, publicPageRouter } from '../dist/server/siteAddresses.js'

const site = { title: 'Somefreq', origin: 'https://somefreq.com', addresses: publicPageAddresses }
const page = (slug, name, imageUrl = null) => ({ slug, name, imageUrl })
const tag = (head, property) => head.meta.find((meta) => meta.property === property)?.content
const canonical = (head) => head.link[0]?.href

test("a page is titled with its name and the site's, at home the site's alone", () => {
	const shown = publicPageHead({ route: 'page', page: page('news', 'News', '/n.png') }, site)
	assert.equal(shown.title, 'News · Somefreq')
	assert.equal(canonical(shown), 'https://somefreq.com/preview/news')
	assert.equal(tag(shown, 'og:title'), 'News')
	assert.equal(tag(shown, 'og:image'), 'https://somefreq.com/n.png')
	assert.equal(tag(shown, 'og:site_name'), 'Somefreq')
	assert.equal(tag(shown, 'og:type'), 'article')

	// The home page, at `/` or at its preview address, is `/`.
	const home = publicPageHead({ route: 'page', page: page('home', 'Home') }, site)
	assert.equal(home.title, 'Somefreq')
	assert.equal(canonical(home), 'https://somefreq.com/')
	assert.equal(tag(home, 'og:type'), 'website')
	assert.equal(tag(home, 'og:image'), undefined)
})

test("nothing found, or any other address, is the site's title alone", () => {
	for (const reads of [{ route: 'page', page: null }, { route: 'other' }])
		assert.deepEqual(publicPageHead(reads, site), { title: 'Somefreq', link: [], meta: [] })
	assert.deepEqual(
		publicPageHead(
			{ route: 'collection', collection: null, collectionPages: [], open: null },
			site,
		),
		{ title: 'Somefreq', link: [], meta: [] },
	)
})

test("an unpublished collection is the site's title alone", () => {
	const collection = { slug: 'work', name: 'Work', published: false }
	assert.deepEqual(
		publicPageHead({ route: 'collection', collection, collectionPages: [], open: null }, site),
		{ title: 'Somefreq', link: [], meta: [] },
	)
})

test("a collection is its own address, and a page it opens the page's, if it's one of its", () => {
	const collection = { slug: 'work', name: 'Work', published: true }
	const cards = [page('logo', 'A logo', '/logo.png')]
	const at = (open) =>
		publicPageHead({ route: 'collection', collection, collectionPages: cards, open }, site)
	assert.equal(at(null).title, 'Work · Somefreq')
	assert.equal(canonical(at(null)), 'https://somefreq.com/c/work')
	assert.equal(canonical(at('logo')), 'https://somefreq.com/preview/logo')
	assert.equal(at('logo').title, 'A logo · Somefreq')
	assert.equal(tag(at('logo'), 'og:image'), 'https://somefreq.com/logo.png')
	assert.equal(canonical(at('elsewhere')), 'https://somefreq.com/c/work')
})

test("any address but a public page's is the site's own, matched without a warning", (t) => {
	const warnings = []
	t.mock.method(console, 'warn', (...words) => warnings.push(words.join(' ')))
	const named = (address) => publicPageRouter.resolve(address).name
	assert.deepEqual(['/', '/c/x', '/preview/x/'].map(named), ['home', 'collection', 'page'])
	assert.equal(publicPageRouter.resolve('/preview/a%20b').params['slug'], 'a b')
	for (const address of ['/editor', '/docs/a/b']) {
		assert.ok(!['home', 'collection', 'page'].includes(named(address)), address)
	}
	assert.deepEqual(warnings, [])
})
