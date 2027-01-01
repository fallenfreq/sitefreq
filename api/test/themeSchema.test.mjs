// From api/: pnpm test, which builds dist/ first. The published JSON Schema is current, and says
// what the theme file schema's own checks say: each check written twice (as code, and in JSON
// Schema's words) has a file that breaks only it, refused by both.
import { Ajv2020 } from 'ajv/dist/2020.js'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { NAME_KINDS, RELEASE_NAMES, releaseAnswers } from '../dist/domain/releaseNames.js'
import { LONGEST_SHAPE_KEY } from '../dist/domain/shapeKey.js'
import {
	THEME_NAME_SHAPES,
	themeFile,
	themeFileJsonSchema,
	themeFileSchemaFor,
} from '../dist/domain/themeFile.js'
import {
	parts,
	settingParentPartReads,
	themeReleases,
	themeRules,
	themes,
} from '../dist/schemas/theme.js'
import { engines } from './themeFiles.mjs'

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
	engines: { ...engines },
	colorScheme: 'light',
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

test('a rule in any state naming a state class for a browser state, both accept', () => {
	const file = sample()
	file.rules[0].classes = ['sf-chip', 'sf-on-hover']
	file.rules[0].inAnyState = true
	assert.deepEqual(verdicts(file), { schema: true, published: true })
})

// The published schema names no classes, so this one is the file schema's alone.
test('a rule in any state naming no state class for a browser state is refused, saying which', () => {
	const file = sample()
	file.rules[0].classes = ['sf-chip', 'sf-on-current']
	file.rules[0].inAnyState = true
	const result = themeFile.safeParse(file)
	assert.equal(result.success, false)
	assert.match(result.error.issues[0].message, /^A rule in any state names one of sf-on-hover, /)
})

test('a theme made on a Sitefreq 0.x, before its 1.0.0, both accept', () => {
	for (const sitefreq of ['>=0.1.0', '>=0.0.0'])
		assert.deepEqual(verdicts({ ...sample(), engines: { sitefreq } }), {
			schema: true,
			published: true,
		})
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
	'a code colour by a meaning the format has not': (file) => {
		file.rules[0].properties.color.value = { codeColor: 'foreground' }
	},
	// Required in a child too (T-343).
	'no light or dark': (file) => {
		delete file.colorScheme
	},
	'a colour scheme other than light or dark': (file) => {
		file.colorScheme = 'light dark'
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
	// A theme's own release is from 1.0.0 (T-204), Sitefreq's isn't (T-297).
	'a release before 1.0.0': (file) => {
		file.version = '0.9.0'
	},
	// Only `>=` a Sitefreq version, as semver writes its numbers.
	...Object.fromEntries(
		['^1.0.0', '1.0.0', '>= 1.0.0', '>=1.0', '>=1.0.0-beta.1', '>=01.0.0', '>=0.01.0'].map(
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

test("each text's length is its column's, so a file that passes is never refused as it's stored", () => {
	const at = (path) => path.reduce((schema, key) => schema[key], published).maxLength
	const part = ['properties', 'parts', 'additionalProperties', 'properties']
	for (const [path, column] of [
		[['properties', 'name'], themeReleases.name],
		[['properties', 'class'], themeReleases.activationClass],
		[['properties', 'version'], themeReleases.version],
		[['properties', 'engines', 'properties', 'sitefreq'], themeReleases.sitefreqRange],
		[['properties', 'parent', 'properties', 'versions'], themeReleases.parentVersions],
		[['properties', 'author'], themes.author],
		[['properties', 'parts', 'propertyNames'], parts.name],
		[['properties', 'parentParts', 'propertyNames'], settingParentPartReads.partName],
		[[...part, 'label'], parts.label],
		[[...part, 'type'], parts.valueType],
	]) {
		assert.ok(column.length > 0)
		assert.equal(at(path), column.length, path.join('.'))
	}
	assert.equal(LONGEST_SHAPE_KEY, themeRules.shapeKey.length)
	const named = (length) => verdicts({ ...sample(), name: 'x'.repeat(length) })
	const longest = themeReleases.name.length
	assert.deepEqual(named(longest), { schema: true, published: true })
	assert.deepEqual(named(longest + 1), { schema: false, published: false })
})

test('a name people read is one line, with no space at either end, in any language', () => {
	const asName = (name) => verdicts({ ...sample(), name })
	const asLabel = (label) =>
		verdicts({ ...sample(), parts: { 'fill-alpha': { label, type: '<number>' } } })
	for (const name of [
		'',
		' ',
		' Sea',
		'Sea ',
		'Sea\nside',
		'Sea\tside',
		'Sea\u2028side',
		'Sea\n',
	])
		for (const verdict of [asName(name), asLabel(name)])
			assert.deepEqual(verdict, { schema: false, published: false }, JSON.stringify(name))
	for (const name of ['S', 'Sea side', '海', 'Été (2)', 'بحر', 'Sea 🌊'])
		for (const verdict of [asName(name), asLabel(name)])
			assert.deepEqual(verdict, { schema: true, published: true }, JSON.stringify(name))
})

test("a part's type that takes more pieces than a value may have is refused, however it's written", () => {
	const issues = (type) =>
		themeFile
			.safeParse({ ...sample(), parts: { wide: { label: 'Wide', type } } })
			.error?.issues.map(({ message }) => message) ?? []
	for (const type of [
		'<length>{301}',
		'<length>{1,1000000000}',
		'<length>#{200000}',
		'<length>{200000,}',
		'[ <length>{20} ]{20}',
		'[ <length>{200} <color>{200} ]',
		// Each nested repeat doubles the least that's written.
		`${'['.repeat(18)}<length>${']+'.repeat(18)}`,
		`${'['.repeat(18)}<length>${']{1,}'.repeat(18)}`,
		`${'['.repeat(18)}<length>${']#'.repeat(18)}`,
	])
		assert.match(issues(type)[0] ?? '', /takes a value of over 300 pieces/, type)
	for (const type of [
		'<length>{300}',
		'<length>{1,4}',
		'<length>#',
		'<length>+',
		'<length>*',
		'[ <length> | <percentage> | auto ]{1,150}',
	])
		assert.deepEqual(issues(type), [], type)
})

test('an ID has one written form, in lower case', () => {
	const id = sample().id.toUpperCase()
	assert.deepEqual(verdicts({ ...sample(), id }), { schema: false, published: false })
	assert.deepEqual(verdicts({ ...sample(), parent: { id, versions: '^1.0.0' } }), {
		schema: false,
		published: false,
	})
})

test('a version semver could not compare is refused', () => {
	for (const version of ['9007199254740993.0.0', '1.99999999999999999.0'])
		assert.deepEqual(verdicts({ ...sample(), version }), { schema: false, published: false })
	assert.deepEqual(verdicts({ ...sample(), engines: { sitefreq: '>=9007199254740993.0.0' } }), {
		schema: false,
		published: false,
	})
})

test("the file's schema takes the names it's given, and only those", () => {
	const file = sample()
	file.rules[0].classes = ['sf-of-another-release']
	assert.equal(themeFile.safeParse(file).success, false)
	const others = { ...RELEASE_NAMES, class: ['sf-of-another-release'] }
	assert.equal(themeFileSchemaFor(others).safeParse(file).success, true)
	assert.equal(themeFileSchemaFor(others).safeParse(sample()).success, false)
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
		// A page's own style can set a code colour too.
		[
			{ function: 'image', args: [{ codeColor: 'background' }] },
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

// A value nested `levels` deep: calc() inside calc(), a number at the bottom.
const nested = (levels) => {
	let value = 1
	for (let level = 1; level < levels; level++) value = { function: 'calc', args: [value] }
	return value
}
// A run of `pieces` pieces: numbers and commas.
const run = (pieces) => Array.from({ length: pieces }, (_, at) => (at % 2 === 0 ? 1 : ','))
const LIMIT =
	'A value has at most 8 levels (functions, brackets and choices inside each other) and 300 pieces: this has more'
const refusal = (file) => {
	const parsed = themeFile.safeParse(file)
	assert.ok(!parsed.success)
	return parsed.error.issues.map(({ path, message }) => ({ path, message }))
}

test("the safety limit: a value's levels and pieces up to it are taken", () => {
	for (const value of [nested(8), run(300)]) {
		const file = sample()
		file.rules[0].properties = { width: { value } }
		file.parts['fill-alpha'].default = value
		assert.ok(themeFile.safeParse(file).success)
	}
	for (const name of ['root.json', 'dark.json'])
		assert.ok(
			themeFile.safeParse(JSON.parse(readFileSync(new URL(name, THEMES), 'utf8'))).success,
		)
})

test('the safety limit: one level or piece over it is refused at the value, wherever the value is', () => {
	for (const value of [nested(9), run(301)]) {
		const file = sample()
		file.rules[0].properties = { width: { value } }
		file.parts['fill-alpha'].default = value
		file.parts.ring = { label: 'Ring', type: '<length>', formula: value }
		file.tokens = { '--sf-text-base': { value } }
		assert.deepEqual(refusal(file), [
			{ path: ['tokens', '--sf-text-base', 'value'], message: LIMIT },
			{ path: ['parts', 'fill-alpha', 'default'], message: LIMIT },
			{ path: ['parts', 'ring', 'formula'], message: LIMIT },
			{ path: ['rules', 0, 'properties', 'width', 'value'], message: LIMIT },
		])
	}
})

test('the safety limit: a value nested 100,000 deep is refused, not a crash', () => {
	const deepShadow = { color: nested(100_000), offsetX: 0, offsetY: 0, blur: 0, spread: 0 }
	const deepChoice = (levels) => {
		let value = 1
		for (let level = 1; level < levels; level++) value = { firstSet: [value, 0] }
		return value
	}
	for (const value of [nested(100_000), deepChoice(100_000)]) {
		const file = sample()
		file.rules[0].properties = { width: { value } }
		assert.deepEqual(refusal(file), [
			{ path: ['rules', 0, 'properties', 'width', 'value'], message: LIMIT },
		])
	}
	const file = sample()
	file.tokens = { '--sf-shadow-md': { value: deepShadow } }
	assert.deepEqual(refusal(file), [
		{ path: ['tokens', '--sf-shadow-md', 'value'], message: LIMIT },
	])
})

// What the file's schema says of one value: each issue's path within the value and its message.
const saysOf = (value, where = 'property') => {
	const file = sample()
	if (where === 'token') file.tokens = { '--sf-shadow-md': { value } }
	else file.rules[0].properties = { width: { value } }
	const parsed = themeFile.safeParse(file)
	assert.ok(!parsed.success)
	const at = where === 'token' ? 3 : 5
	return parsed.error.issues.map(({ path, message }) => [path.slice(at).join('.'), message])
}

test('a value in no form is told the form its own key says it meant, and only that reason', () => {
	assert.deepEqual(saysOf({ function: 'calc' }), [
		['', 'Read by its "function" key: args: Invalid input: expected array, received undefined'],
	])
	assert.deepEqual(saysOf({ colorSpace: 'srgb', components: [1, 0.5], alpha: 1 }), [
		[
			'',
			'Read by its "colorSpace" key: components: Too small: expected array to have >=3 items',
		],
	])
	assert.deepEqual(saysOf([1, { unit: 'px' }]), [
		[
			'',
			'1: Read by its "unit" key: value: Invalid input: expected number, received undefined',
		],
	])
	const shadow = { color: 0, offsetX: 0, offsetY: 0, blur: 0 }
	assert.deepEqual(saysOf(shadow, 'token'), [
		[
			'',
			'Read by its "color" key: spread: Invalid input: expected a value, received undefined',
		],
	])
	assert.deepEqual(saysOf({ function: 'calc' }, 'token'), [
		['', 'Read by its "function" key: args: Invalid input: expected array, received undefined'],
	])
})

test("a value whose keys name no one form keeps zod's own message", () => {
	assert.deepEqual(saysOf({}), [['', 'Invalid input']])
	assert.deepEqual(saysOf({ function: 'calc', unit: 'px' }), [['', 'Invalid input']])
})
