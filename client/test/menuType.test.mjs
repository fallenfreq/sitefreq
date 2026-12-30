// From client/: pnpm test. The `menu` of a `site-nav` and the main menu are one type (@sitefreq/shared/menu):
// what the main menu takes, a page's nav does too, or it would show nothing for `{{mainMenu}}`.
import { takenBy } from '@sitefreq/api/siteDataEntries'
import { faultsIn } from '@sitefreq/shared/dataSchema'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { settingsReaderOf } from '../build/componentSettings/readSettings.ts'

const at = (file) => fileURLToPath(new URL(file, import.meta.url))
const { menu } = settingsReaderOf(at('../tsconfig.app.json')).read(
	at('../src/components/SiteNavBlock.vue'),
).settings

const byMainMenu = (value) => {
	const taken = takenBy('mainMenu', value)
	return 'value' in taken ? taken.value : null
}
const link = { title: 'A', to: '/a' }

test('every menu the main menu takes, as it keeps it, a nav on a page takes', () => {
	const addresses = [
		'/',
		'/a#b',
		'/a?b=c d',
		'/..//e.com',
		'https://example.com',
		'HTTPS://example.com',
		' https://example.com ',
		'http:example.com',
		'mailto:a@example.com',
		'tel:+441234',
	]
	for (const to of addresses) {
		const kept = byMainMenu([{ title: 'A', to }])
		assert.ok(kept, to)
		assert.deepEqual(faultsIn(menu.takes, kept), [], to)
	}
	const group = { title: 'B', icon: 'info', children: [link, { ...link, icon: 'mail' }] }
	assert.deepEqual(faultsIn(menu.takes, byMainMenu([link, group])), [])
})

test('what neither takes', () => {
	const unsafe = [
		'javascript:alert(1)',
		' javascript:a',
		'//e.com',
		'/\\e.com',
		'/\t/e.com',
		'data:,a',
		'a',
	]
	const wrong = [
		...unsafe.map((to) => ({ title: 'A', to })),
		{ title: 'A' },
		{ to: '/a' },
		{ title: ' ', to: '/a' },
		{ ...link, icon: 'Info' },
		{ ...link, children: [link] },
		{ title: 'A', children: [] },
		{ title: 'A', children: [{ title: 'B', children: [link] }] },
		{ title: 'A', children: [{ title: 'B', to: 'javascript:a' }] },
		'About',
	]
	for (const item of wrong) {
		assert.equal(byMainMenu([item]), null, JSON.stringify(item))
		assert.notDeepEqual(faultsIn(menu.takes, [item]), [], JSON.stringify(item))
	}
})
