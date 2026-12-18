// From api/: pnpm test, which builds dist/ first. The published JSON Schema is current, and says
// what the theme file schema's own checks say: each check written twice (as code, and in JSON
// Schema's words) has a file that breaks only it, refused by both.
import { Ajv2020 } from 'ajv/dist/2020.js'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { themeFile, themeFileJsonSchema } from '../dist/domain/themeFile.js'

const THEMES = new URL('../themes/', import.meta.url)
const PUBLISHED = 'theme.schema.json'
const published = JSON.parse(readFileSync(new URL(PUBLISHED, THEMES), 'utf8'))

test('the published JSON Schema is current', () => {
	assert.deepEqual(published, themeFileJsonSchema(), 'Run `pnpm themes:schema` to make it again')
})

// Formats are left to the patterns zod writes beside them.
const publishedAccepts = new Ajv2020({ allErrors: true, validateFormats: false }).compile(published)
const verdicts = (file) => ({
	schema: themeFile.safeParse(file).success,
	published: publishedAccepts(file),
})

const colour = { colorSpace: 'srgb', components: [1, 0.8, 0.9], alpha: 1 }
const sample = () => ({
	format: 1,
	id: '5f0c7a52-3a1e-4c2b-9d7e-2b8f6a1c4d3e',
	name: 'Sample',
	class: 'sample',
	version: '1.0.0',
	parts: { 'fill-alpha': { label: 'Fill strength', type: '<number>', default: 0.85 } },
	rules: [{ classes: ['sf-chip'], properties: { color: { value: colour } } }],
})

test('a theme file both accept', () => {
	assert.deepEqual(verdicts(sample()), { schema: true, published: true })
})

const faults = {
	'a class named twice': (file) => {
		file.rules[0].classes = ['sf-chip', 'sf-chip']
	},
	'a property made twice': (file) => {
		file.rules[0].makes = ['color', 'color']
	},
	'an empty map': (file) => {
		file.rules[0].parts = {}
	},
	'a rule with two of inside, hasChild and has': (file) => {
		file.rules[0].inside = ['sf-toast']
		file.rules[0].has = ['sf-icon']
	},
	'a rule that sets nothing': (file) => {
		delete file.rules[0].properties
	},
	'a part with a default and a formula': (file) => {
		file.parts['fill-alpha'].formula = 0.5
	},
	'parts without a class': (file) => {
		delete file.class
	},
	"values for a parent's parts without a parent": (file) => {
		file.parentParts = { 'fill-alpha': { value: 0.5 } }
	},
	"a colour's name": (file) => {
		file.rules[0].properties.color.value = 'red'
	},
	'a role of a token with no pieces': (file) => {
		file.rules[0].properties.color.value = { token: '--sf-spacing-md', role: 'color' }
	},
	"a role that isn't one of its token's pieces": (file) => {
		file.rules[0].properties.color.value = { token: '--sf-shadow-md', role: 'notARole' }
	},
}
for (const [fault, make] of Object.entries(faults))
	test(`both refuse ${fault}`, () => {
		const file = sample()
		make(file)
		assert.deepEqual(verdicts(file), { schema: false, published: false })
	})

test("a token read's role is one of its token's pieces, as its shape has them", () => {
	const withRead = (read) => {
		const file = sample()
		file.rules[0].properties.color.value = read
		return themeFile.safeParse(file)
	}
	for (const role of ['color', 'offsetX', 'offsetY', 'blur', 'spread', 'inset'])
		assert.ok(withRead({ token: '--sf-shadow-md', role }).success, role)
	assert.match(
		withRead({ token: '--sf-shadow-md', role: 'notARole' }).error.message,
		/--sf-shadow-md's pieces are color, offsetX, offsetY, blur, spread, inset/,
	)
	assert.match(
		withRead({ token: '--sf-spacing-md', role: 'color' }).error.message,
		/--sf-spacing-md has no pieces to read/,
	)
})

for (const name of readdirSync(THEMES).filter((name) => name.endsWith('.json'))) {
	if (name === PUBLISHED) continue
	test(`both accept ${name}`, () => {
		const file = JSON.parse(readFileSync(new URL(name, THEMES), 'utf8'))
		assert.deepEqual(verdicts(file), { schema: true, published: true })
	})
}
