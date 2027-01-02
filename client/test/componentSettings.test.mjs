// From client/: pnpm test. A component's settings as they're read from its types
// (build/componentSettings/), and what's then said of a value (@sitefreq/shared/dataSchema).
import { Validator } from '@cfworker/json-schema'
import { KEPT_AS } from '@sitefreq/shared/componentSettings'
import { faultsIn } from '@sitefreq/shared/dataSchema'
import vue from '@vitejs/plugin-vue'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer, parseSync } from 'vite'
import { componentSettings, withSettings } from '../build/componentSettings/plugin.ts'
import { fileChanged, settingsReaderOf } from '../build/componentSettings/readSettings.ts'

const here = (file) => fileURLToPath(new URL(`componentSettings/${file}`, import.meta.url))
const reader = settingsReaderOf(here('tsconfig.app.json'))
const { settings, from } = reader.read(here('PlainData.vue'))

const link = {
	type: 'object',
	properties: {
		title: { type: 'string', minLength: 1 },
		to: {
			type: 'string',
			pattern: '^/',
			description: 'an address on this site, such as /about',
		},
		children: false,
	},
	required: ['title', 'to'],
}

test("a prop's type is read in full, wherever it's written", () => {
	const takes = Object.fromEntries(
		Object.entries(settings).map(([name, setting]) => [name, setting.takes]),
	)
	assert.deepEqual(takes, {
		team: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					name: { type: 'string' },
					role: { type: 'string' },
					photo: { type: 'string' },
				},
				required: ['name', 'role'],
			},
		},
		menu: {
			type: 'array',
			items: {
				anyOf: [
					link,
					{
						type: 'object',
						properties: {
							title: { type: 'string' },
							to: false,
							children: { type: 'array', items: link, minItems: 1 },
						},
						required: ['title', 'children'],
					},
				],
			},
		},
		columns: { enum: [2, 3, 4] },
		loud: { type: 'boolean' },
		staff: { type: 'number' },
		words: { anyOf: [{ enum: [null] }, { type: 'string' }] },
		address: {
			anyOf: [{ enum: [null] }, { type: 'string', pattern: '^https:', description: '' }],
		},
		three: { type: 'array', items: { type: 'string' }, minItems: 3 },
		five: { type: 'string', minLength: 5 },
		positive: { type: 'number', exclusiveMinimum: 0 },
		hours: {
			type: 'object',
			properties: {},
			required: [],
			additionalProperties: { type: 'string' },
		},
		comments: {
			type: 'array',
			items: { $ref: '#/definitions/type1' },
			definitions: {
				type1: {
					type: 'object',
					properties: {
						words: { type: 'string' },
						replies: {
							type: 'array',
							items: { $ref: '#/definitions/type1' },
							minItems: 1,
						},
					},
					required: ['words'],
				},
			},
		},
		json: takes.json,
		first: link,
		second: link,
	})
	assert.ok(from.has(here('types.ts')))
})

test('a prop is required when its component has nothing of its own for it', () => {
	const required = Object.keys(settings).filter((name) => settings[name].isRequired)
	assert.deepEqual(required, ['team'])
})

test("a required prop that isn't plain data is named with why, and an optional one is no setting", () => {
	const { settings: read, cannotBeGiven } = reader.read(here('NotData.vue'))
	assert.deepEqual(Object.keys(read), ['title'])
	assert.deepEqual(Object.keys(cannotBeGiven).sort(), [
		'anything',
		'icon',
		'onPick',
		'place',
		'size',
		'years',
	])
	assert.equal(cannotBeGiven.onPick, "it is () => void, which isn't plain data")
})

test("a tag on a type it isn't for stops the build, saying where", () => {
	assert.throws(
		() => reader.read(here('WrongTag.vue')),
		(error) =>
			/WrongTag\.vue: its prop links can't be read/.test(error.message)
			&& /@pattern is on a type it isn't for/.test(error.cause.message),
	)
})

const said = (name, value) =>
	faultsIn(settings[name].takes, value).map(({ path, what }) => [...path, what].join(' '))
const right = { title: 'About', to: '/about' }

test("what's wrong is said where it is, by the type it's nearest", () => {
	assert.deepEqual(said('team', [{ name: 'Al', role: 'Baker' }, { name: 'Jo' }]), [
		'1 has no role',
	])
	assert.deepEqual(said('team', 'Al'), ['is "Al": it takes a list […]'])
	assert.deepEqual(said('columns', 9), ['is 9: it takes 2, 3 or 4'])
	assert.deepEqual(said('words', 9), ['is 9: it takes null or text'])
	assert.deepEqual(said('address', 'http://a'), ['is "http://a", which it doesn\'t take'])
	assert.deepEqual(said('three', ['a']), ['has fewer than 3 items'])
	assert.deepEqual(said('five', 'abc'), ['has fewer than 5 characters'])
	assert.deepEqual(said('positive', 0), ['is 0: it takes a number more than 0'])
	assert.deepEqual(said('positive', 0.5), [])
	assert.deepEqual(said('json', { a: [1, { b: [undefined] }] }), [
		'a 1 b 0 is undefined: it takes null, true or false, text, a number, a list […] or a group {…}',
	])
	assert.deepEqual(said('hours', { mon: 9 }), ['mon is 9: it takes text'])
	assert.deepEqual(said('comments', [{ words: 'Hi', replies: [{}] }]), [
		'0 replies 0 has no words',
	])
	const group = { title: 'More', children: [right] }
	assert.deepEqual(said('menu', [right, group]), [])
	assert.deepEqual(said('menu', [{ ...group, to: '/more' }]), [
		"0 has children, which doesn't go with the rest of it",
	])
	assert.deepEqual(said('menu', [{ title: 'About' }]), ['0 has no to'])
	assert.deepEqual(said('menu', [{ to: '/about' }]), ['0 has no title'])
	assert.deepEqual(said('menu', [{ children: [right] }]), ['0 has no title'])
	assert.deepEqual(said('menu', [{ ...group, children: [] }]), ['0 children is empty'])
	assert.deepEqual(said('menu', [{ ...right, title: '' }]), ['0 title is empty'])
	assert.deepEqual(said('menu', [{ ...group, children: [right, { ...right, to: 'x' }] }]), [
		`0 children 1 to is "x", which it doesn't take: an address on this site, such as /about`,
	])
})

test("a property the type doesn't name is accepted, as TypeScript does", () => {
	assert.deepEqual(said('team', [{ name: 'Al', role: 'Baker', phone: '1' }]), [])
})

test('a value fits when JSON Schema says so', () => {
	const values = [
		null,
		true,
		-1,
		0,
		0.5,
		2,
		9,
		'',
		'Al',
		[],
		{},
		[1],
		{ mon: '9 to 5' },
		[right],
		[{ ...right, children: [right] }],
		[{ title: 'More', children: [right] }],
		[{ title: 'More', children: [] }],
		[{ name: 'Al', role: 'Baker' }],
		[{ words: 'Hi', replies: [{ words: 'Hello', replies: [] }] }],
		[{ words: 'Hi', replies: [{ replies: [] }] }],
		{ a: [1, { b: null }] },
		['a', 'b', 'c'],
		'https://a',
	]
	for (const [name, { takes }] of Object.entries(settings))
		for (const value of values)
			assert.equal(
				faultsIn(takes, value).length === 0,
				new Validator(takes, '7').validate(value).valid,
				`${name}: ${JSON.stringify(value)}`,
			)
})

test('a type in a file made later is found at the next change, and one changed or gone is as it is now', () => {
	const folder = mkdtempSync(here('made-'))
	const [component, types, tsconfig] = ['Late.vue', 'late.ts', 'tsconfig.app.json'].map((file) =>
		join(folder, file),
	)
	const readNow = () => settingsReaderOf(tsconfig).read(component)
	const save = (file, text) => {
		writeFileSync(file, text)
		fileChanged(tsconfig, file, false)
	}
	try {
		writeFileSync(tsconfig, '{ "extends": "../tsconfig.app.json", "include": ["*.vue"] }')
		save(
			component,
			`<script setup lang="ts">
import type { Late } from './late'
defineProps<{ late: Late }>()
</script>`,
		)
		assert.deepEqual(readNow().cannotBeGiven, { late: "it is Late, which can't be found" })
		save(types, 'export type Late = string')
		assert.deepEqual(readNow().settings.late.takes, { type: 'string' })
		save(types, 'export type Late = number')
		assert.deepEqual(readNow().settings.late.takes, { type: 'number' })
		rmSync(types)
		fileChanged(tsconfig, types, true)
		assert.deepEqual(readNow().cannotBeGiven, { late: "it is Late, which can't be found" })
	} finally {
		rmSync(folder, { recursive: true })
	}
})

test('settings are kept on a component so one nothing uses is still dropped', () => {
	// As the Vue plugins write it in development: over several lines, marked as free of side effects.
	const kept = withSettings(
		'A.vue',
		'const _sfc_main = {}\nexport default /* @__PURE__ */ _export_sfc(_sfc_main, [\n\t["render", _sfc_render],\n\t["__scopeId", "data-v-1"],\n\t["__file", "A.vue"]\n]);\n',
		{ settings: {}, cannotBeGiven: {} },
	)
	assert.equal(
		kept,
		`const _sfc_main = {}\nexport default /*#__PURE__*/Object.assign( /* @__PURE__ */ _export_sfc(_sfc_main, [\n\t["render", _sfc_render],\n\t["__scopeId", "data-v-1"],\n\t["__file", "A.vue"]\n]), {"${KEPT_AS}":{"settings":{},"cannotBeGiven":{}}});\n`,
	)
	assert.equal(withSettings('A.vue', 'const a = 1', { settings: {}, cannotBeGiven: {} }), null)
})

test("a component served by Vite's dev server still parses", async (t) => {
	const vite = await createServer({
		root: here(''),
		configFile: false,
		logLevel: 'silent',
		plugins: [vue(), componentSettings(here(''))],
		server: { middlewareMode: true, ws: false },
		// Closing at once stops pre-bundling, which the component's vue import waits on, so it would never close.
		optimizeDeps: { noDiscovery: true },
	})
	t.after(() => vite.close())
	const served = await vite.transformRequest('/PlainData.vue')
	assert.deepEqual(parseSync('PlainData.js', served.code).errors, [])
})
