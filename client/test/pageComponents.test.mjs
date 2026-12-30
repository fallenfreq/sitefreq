// From client/: pnpm test.
import { KEPT_AS } from '@sitefreq/shared/componentSettings'
import { getSchema } from '@tiptap/core'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getContentExtensions } from '../src/config/editor/contentExtensions.ts'
import { editorComponents } from '../src/config/editor/editorComponents.ts'
import { joinPageComponents } from '../src/config/editor/pageComponents.ts'

// A site's own component, as a site would write one.
const siteCard = {
	uuid: '0b6f1c0e-2f55-4a8e-9a43-6d2b3c1e7f10',
	alias: 'site-card',
	component: {
		[KEPT_AS]: {
			settings: { tone: { takes: { enum: ['plain', 'loud'] }, isRequired: false } },
			cannotBeGiven: {},
		},
	},
	content: 'block*',
}
const platform = Object.values(editorComponents)

test("with no site components, the list is the platform's", () => {
	assert.deepEqual(joinPageComponents(), platform)
})

test("a site's components come after the platform's, in the site's order", () => {
	const siteNote = {
		...siteCard,
		uuid: '5d1e8a37-0c9b-4f62-8e15-2a7b9c4d6e03',
		alias: 'site-note',
	}
	assert.deepEqual(joinPageComponents([siteCard, siteNote]), [...platform, siteCard, siteNote])
})

test("an ID that isn't a strict UUID is refused, so no built-in block is replaced", () => {
	for (const uuid of [
		'image',
		'card',
		'0B6F1C0E-2F55-4A8E-9A43-6D2B3C1E7F10',
		'0b6f1c0e-2f55-0a8e-9a43-6d2b3c1e7f10',
		'0b6f1c0e-2f55-4a8e-1a43-6d2b3c1e7f10',
		'0b6f1c0e2f554a8e9a436d2b3c1e7f10',
	])
		assert.throws(
			() => joinPageComponents([{ ...siteCard, uuid }]),
			/<site-card> needs a UUID as its ID/,
			uuid,
		)
})

test('an ID used twice is refused, naming both', () => {
	const copy = { ...siteCard, alias: 'site-copy' }
	assert.throws(
		() => joinPageComponents([siteCard, copy]),
		/<site-card> and <site-copy> have the same ID/,
	)
	const platformId = { ...siteCard, uuid: editorComponents.LayoutStack.uuid }
	assert.throws(() => joinPageComponents([platformId]), /<layout-stack> and <site-card>/)
})

test("a tag used twice is refused, the platform's too", () => {
	const sameTag = { ...siteCard, alias: 'layout-stack' }
	assert.throws(
		() => joinPageComponents([sameTag]),
		/Two page components use the tag <layout-stack>/,
	)
})

test('a tag without a hyphen is refused', () => {
	assert.throws(
		() => joinPageComponents([{ ...siteCard, alias: 'table' }]),
		/<table> needs a hyphen/,
	)
})

test("a component the build didn't make, or that needs what a page can't give, is refused", () => {
	assert.throws(
		() => joinPageComponents([{ ...siteCard, component: {} }]),
		/<site-card> isn't one the site's build made from a \.vue file/,
	)
	const picker = {
		[KEPT_AS]: {
			settings: {},
			cannotBeGiven: { onPick: "it is () => void, which isn't plain data" },
		},
	}
	assert.throws(
		() => joinPageComponents([{ ...siteCard, component: picker }]),
		/<site-card> needs onPick, which a page can't give it: it is \(\) => void/,
	)
})

test("a setting that doesn't fit is kept as it's written, and never stops a page opening", () => {
	const schema = getSchema(getContentExtensions({ components: joinPageComponents([siteCard]) }))
	const card = { type: siteCard.uuid, attrs: { tone: '{{x' }, content: [{ type: 'paragraph' }] }
	const page = schema.nodeFromJSON({ type: 'doc', content: [card, { type: siteCard.uuid }] })
	assert.equal(page.child(0).attrs.tone, '{{x')
	assert.equal(page.child(1).attrs.tone, null)
	assert.deepEqual(schema.nodes[siteCard.uuid].spec.toDOM(page.child(0))[1], { tone: '{{x' })
})

test("a site's component is saved and reopened with its settings, class, style and id", () => {
	const schema = getSchema(getContentExtensions({ components: joinPageComponents([siteCard]) }))
	const attrs = { tone: 'loud', class: 'sf-gap-4', style: 'color: red', id: 'intro' }
	const page = schema.node('doc', null, [
		schema.nodes[siteCard.uuid].createChecked(attrs, schema.nodes.paragraph.create()),
	])
	const reopened = schema.nodeFromJSON(JSON.parse(JSON.stringify(page.toJSON())))
	assert.ok(reopened.eq(page))
	assert.deepEqual({ ...reopened.firstChild.attrs }, attrs)
})

test("an editor without a site's component can't open a page holding it", () => {
	const platformOnly = getSchema(getContentExtensions({ components: joinPageComponents() }))
	assert.equal(platformOnly.nodes[siteCard.uuid], undefined)
})

test('a component nothing goes in is written as its tag alone, and one that holds blocks with a place for them', () => {
	const siteNav = { ...siteCard, content: '' }
	const written = (component) => {
		const schema = getSchema(
			getContentExtensions({ components: joinPageComponents([component]) }),
		)
		const type = schema.nodes[component.uuid]
		return { isLeaf: type.isLeaf, holes: type.spec.toDOM(type.create()).filter((p) => p === 0) }
	}
	assert.deepEqual(written(siteNav), { isLeaf: true, holes: [] })
	assert.deepEqual(written(siteCard), { isLeaf: false, holes: [0] })
})
