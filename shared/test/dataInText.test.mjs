// From shared/: pnpm test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
	dataInText,
	fillPage,
	spacedDataInText,
	textAt,
	textPaths,
	usesInPage,
} from '../dataInText.ts'

const values = {
	siteTitle: 'Ada & Co',
	mainMenu: [{ title: 'About', to: '/about' }],
	opening_hours: '9 to 5',
	company: {
		phone: '01234 567890',
		staff: 12,
		address: { city: 'Preston' },
		'fax no': '1',
		none: '',
	},
	constructor: { name: 'Smith' },
}
const text = (words, ...marks) => ({
	type: 'text',
	text: words,
	...(marks.length ? { marks } : {}),
})
const link = (href) => ({ type: 'link', attrs: { href, target: '_blank' } })
const page = (...content) => ({ type: 'doc', content: [{ type: 'paragraph', content }] })
const fill = (content) => fillPage(content, values, (address) => !address.startsWith('whatsapp:'))

test('a path in double braces stands for a value, and nothing else does', () => {
	assert.deepEqual(dataInText('Ring {{company.phone}}, or {{siteTitle}}'), [
		{ from: 5, to: 22, path: 'company.phone' },
		{ from: 27, to: 40, path: 'siteTitle' },
	])
	for (const other of ['{company}', '{{}}', '{{ company }}', '{{company.}}', '{{1}}', '{{a b}}'])
		assert.deepEqual(dataInText(other), [], other)
})

test('one with spaces inside its braces is found as that', () => {
	assert.deepEqual(
		spacedDataInText('{{ company.phone }} {{siteTitle }} {{siteTitle}} {{ a b }}').map(
			({ path }) => path,
		),
		['company.phone', 'siteTitle'],
	)
})

test('a path leads to a text or a number of the data itself', () => {
	assert.equal(textAt(values, 'company.address.city'), 'Preston')
	assert.equal(textAt(values, 'company.staff'), '12')
	assert.equal(textAt(values, 'constructor.name'), 'Smith')
	for (const none of [
		'company',
		'company.fone',
		'company.none',
		'mainMenu',
		'mainMenu.0.title',
		'siteTitle.length',
		'toString.name',
	])
		assert.equal(textAt(values, none), undefined, none)
})

test('the paths offered are those a sentence can take', () => {
	assert.deepEqual(textPaths(values), [
		'siteTitle',
		'opening_hours',
		'company.phone',
		'company.staff',
		'company.address.city',
		'constructor.name',
	])
})

const codeBlock = { type: 'codeBlock', content: [text('{{company.staff}}')] }

test("a page's paths are those in its words and its links' addresses, not in code", () => {
	const content = page(
		text('{{siteTitle}} {{siteTitle}}'),
		text('Ring', link('tel:{{company.phone}}')),
		text('{{opening_hours}}', { type: 'code' }),
	)
	content.content.push(codeBlock)
	assert.deepEqual(usesInPage(content), ['siteTitle', 'company.phone'])
})

test("what a page's component settings use is found: a whole value by its setting, one in text as in a sentence", () => {
	const component = '7a4c9e15-2d8b-4b36-8f07-c1e5a3d96b42'
	const block = (attrs, ...content) => ({ type: component, attrs, content })
	const content = {
		type: 'doc',
		content: [
			block(
				{ team: '{{team}}', title: 'Call {{company.phone}}', columns: 3, class: '{{a}}' },
				block({ team: '[{ "name": "{{siteTitle}}" }]' }),
				block({ team: '{{team}}' }),
			),
			{ type: 'image', attrs: { alt: '{{b}}' } },
		],
	}
	assert.deepEqual(usesInPage(content), [
		{ path: 'team', component, setting: 'team' },
		'company.phone',
		'siteTitle',
	])
})

test('a page is filled as if its values were typed, its marks and its code kept', () => {
	const bold = { type: 'bold' }
	const code = text('{{siteTitle}}', { type: 'code' })
	const content = page(
		text('Ring {{company.phone}} now', bold),
		text('{{company.phone}}', link('tel:{{company.phone}}')),
		code,
	)
	content.content.push(codeBlock)
	const filled = page(
		text('Ring 01234 567890 now', bold),
		text('01234 567890', link('tel:01234 567890')),
		code,
	)
	filled.content.push(codeBlock)
	assert.deepEqual(fill(content), filled)
})

test('a missing value leaves nothing, and its link only the words', () => {
	assert.deepEqual(
		fill(
			page(
				text('Ring '),
				text('{{company.fone}}'),
				text('{{company.none}}'),
				text('us', link('tel:{{company.fone}}')),
			),
		),
		page(text('Ring '), { type: 'text', text: 'us', marks: [] }),
	)
	assert.deepEqual(fill(page(text('{{nothing}}'))), page())
})

test('a link whose filled address is refused is only its words', () => {
	const refused = fillPage(
		page(text('us', link('{{siteTitle}}'))),
		{ siteTitle: 'whatsapp:1' },
		() => false,
	)
	assert.deepEqual(refused, page({ type: 'text', text: 'us', marks: [] }))
})

test('a page with no data in it is given back as it is', () => {
	const content = page(text('Hello'))
	assert.deepEqual(fill(content), content)
	assert.equal(fill('not a page'), 'not a page')
})
