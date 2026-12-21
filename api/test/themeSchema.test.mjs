// From api/: pnpm test, which builds dist/ first. The published JSON Schema is current, and says
// what the theme file schema's own checks say: each check written twice (as code, and in JSON
// Schema's words) has a file that breaks only it, refused by both.
import { Ajv2020 } from 'ajv/dist/2020.js'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { NAME_KINDS, RELEASE_NAMES, releaseAnswers } from '../dist/domain/releaseNames.js'
import { THEME_NAME_SHAPES, themeFile, themeFileJsonSchema } from '../dist/domain/themeFile.js'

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
	engines: { sitefreq: '>=1.0.0' },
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
	'no Sitefreq versions': (file) => {
		delete file.engines
	},
	'the old format field in their place': (file) => {
		delete file.engines
		file.format = 1
	},
	'another engine beside Sitefreq': (file) => {
		file.engines.node = '>=24.0.0'
	},
	// Only `>=` a release from 1.0.0, as semver writes its numbers.
	...Object.fromEntries(
		['^1.0.0', '1.0.0', '>= 1.0.0', '>=0.9.0', '>=1.0', '>=1.0.0-beta.1', '>=01.0.0'].map(
			(range) => [
				`the Sitefreq versions written ${range}`,
				(file) => {
					file.engines.sitefreq = range
				},
			],
		),
	),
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

// ─── Names in two steps, and what loads from elsewhere (T-206) ───────────

const noneDeprecated = () => Object.fromEntries(NAME_KINDS.map((kind) => [kind, []]))
const issuesOf = (file) =>
	themeFile
		.safeParse(file)
		.error.issues.map(({ path, message }) => ({ at: path.join(' / '), message }))
		.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))

test('every name this release has fits its shape', () => {
	for (const [kind, shape] of Object.entries(THEME_NAME_SHAPES))
		for (const name of RELEASE_NAMES[kind]) assert.match(name, shape, `${kind} ${name}`)
})

test("a name of each kind this release hasn't is found once, at its path, and the other checks still run", () => {
	const file = sample()
	file.tokens = { '--sf-gone': { value: 1 } }
	file.parts['fill-alpha'].type = '<gone>'
	file.rules[0] = {
		classes: ['sf-chip', 'sf-gone'],
		element: 'blink',
		decoration: 'marker',
		properties: {
			gone: { value: 1 },
			color: { value: { token: '--sf-gone' } },
			opacity: { value: { value: 1, unit: 'furlong' } },
			'background-color': { value: { colorSpace: 'cmyk', components: [0, 0, 0], alpha: 1 } },
			'background-image': { value: { function: 'gone', args: [1] } },
			'outline-color': { value: { specPart: '--sf-gone' } },
			'box-shadow': { value: { token: '--sf-shadow-md', role: 'glow' } },
		},
		makes: ['gone'],
		// A rule check: at most one of these.
		inside: ['sf-depth-1'],
		has: ['sf-depth-2'],
	}
	// A file check: parts need a class.
	delete file.class
	const rule = 'rules / 0'
	const has = (kind, name) => `This release of Sitefreq has no ${kind} ${name}`
	assert.deepEqual(issuesOf(file), [
		{ at: 'class', message: 'A theme with parts needs a class' },
		{ at: 'parts / fill-alpha / type', message: has('type for a part', '<gone>') },
		{ at: rule, message: 'A rule has at most one of inside, hasChild and has' },
		{ at: `${rule} / classes / 1`, message: has('class', 'sf-gone') },
		{ at: `${rule} / decoration`, message: has('decoration', 'marker') },
		{ at: `${rule} / element`, message: has('element', 'blink') },
		{ at: `${rule} / makes / 0`, message: has('property', 'gone') },
		{
			at: `${rule} / properties / background-color / value / colorSpace`,
			message: has('colour space', 'cmyk'),
		},
		{
			at: `${rule} / properties / background-image / value / function`,
			message: has('function', 'gone'),
		},
		{
			at: `${rule} / properties / box-shadow / value / role`,
			message:
				"This release of Sitefreq has no composite token's part shadow.glow: --sf-shadow-md's pieces are color, offsetX, offsetY, blur, spread, inset",
		},
		{ at: `${rule} / properties / color / value / token`, message: has('token', '--sf-gone') },
		{ at: `${rule} / properties / gone`, message: has('property', 'gone') },
		{ at: `${rule} / properties / opacity / value / unit`, message: has('unit', 'furlong') },
		{
			at: `${rule} / properties / outline-color / value / specPart`,
			message: has("spec's part", '--sf-gone'),
		},
		{ at: 'tokens / --sf-gone', message: has('token', '--sf-gone') },
	])
})

test('a name of the wrong shape is refused by its shape alone', () => {
	const file = sample()
	file.rules[0].classes = ['Not A Class']
	assert.deepEqual(
		issuesOf(file).map(({ at }) => at),
		['rules / 0 / classes / 0'],
	)
	assert.doesNotMatch(issuesOf(file)[0].message, /This release/)
})

test('what would load from elsewhere is refused wherever a value holds it, in any case', () => {
	const address = { text: 'https://elsewhere.example/a.png' }
	for (const [value, what, at] of [
		[{ function: 'url', args: [address] }, 'url()', 'function'],
		[{ function: 'URL', args: [address] }, 'URL()', 'function'],
		[{ function: 'src', args: [address] }, 'src()', 'function'],
		[
			{ function: 'image-set', args: [address, { value: 1, unit: 'x' }] },
			'an address as text in image-set()',
			'args / 0',
		],
		[{ function: 'image', args: [address] }, 'an address as text in image()', 'args / 0'],
		// A read's text is filled in by the browser, so it could be an address.
		[
			{ function: 'image-set', args: [{ part: 'fill-alpha' }, { value: 1, unit: 'x' }] },
			'a read in image-set(), which could hold an address',
			'args / 0',
		],
		[
			{ function: 'image', args: [{ token: '--sf-primary' }] },
			'a read in image(), which could hold an address',
			'args / 0',
		],
		[
			{ function: 'image-set', args: [{ firstSet: [{ part: 'fill-alpha' }, address] }] },
			'a read in image-set(), which could hold an address',
			'args / 0',
		],
		[
			{ firstSet: [{ part: 'fill-alpha' }, { function: 'url', args: [address] }] },
			'url()',
			'firstSet / 1 / function',
		],
	]) {
		const file = sample()
		file.rules[0].properties = { 'background-image': { value } }
		assert.deepEqual(issuesOf(file), [
			{
				at: `rules / 0 / properties / background-image / value / ${at}`,
				message: `A theme loads nothing from elsewhere: ${what}`,
			},
		])
	}
	// A part's default too.
	const file = sample()
	file.parts['fill-alpha'].default = { function: 'url', args: [address] }
	assert.deepEqual(issuesOf(file), [
		{
			at: 'parts / fill-alpha / default / function',
			message: 'A theme loads nothing from elsewhere: url()',
		},
	])
})

test("a release's answer: it has a name, has it deprecated, or hasn't it", () => {
	const names = { ...noneDeprecated(), class: ['sf-card', 'sf-old'] }
	const says = releaseAnswers(names, { ...noneDeprecated(), class: ['sf-old'] })
	assert.equal(says('class', 'sf-card'), 'has')
	assert.equal(says('class', 'sf-old'), 'deprecated')
	assert.equal(says('class', 'sf-gone'), 'hasNot')
	assert.equal(says('token', 'sf-card'), 'hasNot')
})

test('a deprecated name is listed apart in the published schema, marked deprecated, and still taken', () => {
	const schema = themeFileJsonSchema({ ...noneDeprecated(), class: ['sf-chip'] })
	const classes = schema.properties.rules.items.properties.classes.items
	assert.deepEqual(classes.anyOf[1], { type: 'string', enum: ['sf-chip'], deprecated: true })
	assert.ok(!classes.anyOf[0].enum.includes('sf-chip'))
	const accepts = new Ajv2020({ allErrors: true, validateFormats: false }).compile(schema)
	assert.ok(accepts(sample()), 'sf-chip is still taken')
	const file = sample()
	file.rules[0].classes = ['sf-gone']
	assert.ok(!accepts(file))
})
