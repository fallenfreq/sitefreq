// From api/: pnpm test, which builds dist/ first. Parts as the stylesheet writes them: every value
// Root and Dark set parses and reads only what is registered, written or the spec's; and reads,
// defaults, theme-wide values, formulas and steps are written as T-190's plan says.
import { parse } from '@eslint/css-tree'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ThemePartsCss } from '../dist/domain/css/themePartsCss.js'
import { dark, engines, root } from './themeFiles.mjs'

// A ThemePartsCss filled from theme files as the build's pass fills it: the themes, their parts,
// the theme-wide values, then each default and formula. Gives what each refused, by part.
function partsOf(files) {
	const parts = new ThemePartsCss()
	const themeOf = new Map(
		files.map((file) => [
			file.id,
			{ id: file.id, name: file.name, class: file.class, parent: file.parent?.id ?? null },
		]),
	)
	for (const theme of themeOf.values()) parts.addTheme(theme)
	for (const file of files)
		for (const [name, part] of Object.entries(file.parts ?? {}))
			parts.addPart(
				themeOf.get(file.id),
				{
					name,
					passesDown: part.passesDown === true,
					workedOut: part.formula !== undefined,
				},
				part.formula ?? part.default,
			)
	const themeWide = new Map(
		files.map((file) => [
			file.id,
			Object.entries(file.parentParts ?? {}).map(([name, { value }]) =>
				parts.addThemeWide(themeOf.get(file.id), name, value),
			),
		]),
	)
	const refused = new Map()
	for (const file of files)
		for (const name of Object.keys(file.parts ?? {})) {
			const why = parts.writeDefaultOrFormula(themeOf.get(file.id), name)
			if (why) refused.set(name, why)
		}
	return { parts, themeOf, themeWide, refused }
}

const parses = (css, at) => {
	const errors = []
	parse(css, { context: 'value', onParseError: (error) => errors.push(error.message) })
	assert.deepEqual(errors, [], `${at}: ${css}`)
}

// Every value a theme's rules and made properties set, with what it sets.
function* settings(file) {
	for (const [name, { value }] of Object.entries(file.madeProperties ?? {}))
		yield { at: `made ${name}`, target: { kind: 'property', name }, value }
	for (const [index, rule] of (file.rules ?? []).entries())
		for (const [kind, map] of [
			['property', rule.properties],
			['specPart', rule.specParts],
			['own', rule.parts],
			['parent', rule.parentParts],
		])
			for (const [name, { value }] of Object.entries(map ?? {}))
				yield {
					at: `rule ${index}'s ${name}`,
					target:
						kind === 'own' || kind === 'parent'
							? { kind: 'part', whose: kind, name }
							: { kind, name },
					value,
				}
}

test('every value Root and Dark set parses, and reads only parts and steps that are there', () => {
	const { parts, themeOf, themeWide: themeWideOf, refused } = partsOf([root, dark])
	assert.deepEqual([...refused], [])
	const written = []
	for (const file of [root, dark])
		for (const { at, target, value } of settings(file)) {
			const { css, declarations, steps } = parts.writeValue(
				themeOf.get(file.id),
				target,
				value,
			)
			parts.keep(steps)
			parses(css, at)
			for (const [name, declared] of declarations) parses(declared, `${at}, ${name}`)
			written.push(css, ...declarations.map(([, declared]) => declared))
		}
	const themeWide = themeWideOf.get(dark.id)
	const known = new Set([
		...[...parts.registrations().matchAll(/@property (--[\w-]+)/g)].map(([, name]) => name),
		...themeWide.map(([name]) => name),
	])
	for (const css of written)
		for (const [, name] of css.matchAll(/var\((--sfp-[\w-]+)/g))
			assert.ok(known.has(name), `${name} is read but neither registered nor theme-wide`)
	assert.ok(written.length > 100)
})

// A small theme of parts, for the cases.
const px = (value) => ({ value, unit: 'px' })
const base = {
	engines,
	id: '00000000-0000-4000-8000-000000000001',
	name: 'Base',
	class: 'theme-base',
	version: '1.0.0',
	parts: {
		size: { label: 'Size', type: '<length>' },
		room: { label: 'Room', type: '<length>', default: { firstSet: [{ part: 'size' }, px(4)] } },
		edge: { label: 'Edge', type: '<length>', default: px(1) },
		double: {
			label: 'Double',
			type: '<length>',
			formula: { function: 'calc', args: [{ part: 'room' }, '*', 2] },
		},
		tint: { label: 'Tint', type: '<color>', passesDown: true, default: 'white' },
	},
}
const child = {
	engines,
	id: '00000000-0000-4000-8000-000000000002',
	name: 'Child',
	class: 'theme-child',
	version: '1.0.0',
	parent: { id: base.id, versions: '^1.0.0' },
	parentParts: { tint: { value: { token: '--sf-surface-1' } } },
}
const { parts, themeOf, themeWide } = partsOf([base, child])
const write = (value, target = { kind: 'property', name: 'padding-top' }, file = base) =>
	parts.writeValue(themeOf.get(file.id), target, value)

test("a read falls back to the part's default, written in full where it's read", () => {
	assert.deepEqual(write({ part: 'edge' }), {
		css: 'var(--sfp-theme-base_edge, 1px)',
		declarations: [],
		steps: [],
	})
	assert.equal(
		write({ part: 'room' }).css,
		'var(--sfp-theme-base_room, var(--sfp-theme-base_size, 4px))',
	)
	assert.equal(write({ part: 'size' }).css, 'var(--sfp-theme-base_size)')
})

test('a theme-wide value is read before the default, and written where its theme starts', () => {
	assert.equal(
		write({ part: 'tint' }, { kind: 'property', name: 'color' }).css,
		'var(--sfp-theme-base_tint, var(--sfp-theme-base_tint--theme-wide, white))',
	)
	assert.equal(
		write({ parentPart: 'tint' }, { kind: 'property', name: 'color' }, child).css,
		'var(--sfp-theme-base_tint, var(--sfp-theme-base_tint--theme-wide, white))',
	)
	assert.deepEqual(themeWide.get(child.id), [
		['--sfp-theme-base_tint--theme-wide', 'rgb(var(--sf-surface-1))'],
	])
	assert.deepEqual(themeWide.get(base.id), [])
})

test('a formula is declared on the shape that reads it, with what it reads', () => {
	assert.deepEqual(write({ part: 'double' }), {
		css: 'var(--sfp-theme-base_double)',
		declarations: [
			[
				'--sfp-theme-base_double',
				'calc(var(--sfp-theme-base_room, var(--sfp-theme-base_size, 4px)) * 2)',
			],
		],
		steps: [],
	})
	// A formula that reads itself is refused, and its part with it.
	const loop = partsOf([
		{
			...base,
			parts: { self: { label: 'Self', type: '<length>', formula: { part: 'self' } } },
		},
	])
	assert.match(String(loop.refused.get('self')), /^BuildRefusal: It reads itself$/)
	assert.throws(
		() =>
			loop.parts.writeValue(
				loop.themeOf.get(base.id),
				{ kind: 'property', name: 'width' },
				{ part: 'self' },
			),
		/^BuildRefusal: It reads its part self, which is left out$/,
	)
	// A formula part refused while an earlier part's default is written: the default is refused for
	// it, and the formula part, when its own turn comes, still says why it went.
	const earlier = partsOf([
		{
			...base,
			parts: {
				first: { label: 'First', type: '<length>', default: { part: 'loopy' } },
				loopy: { label: 'Loopy', type: '<length>', formula: { part: 'loopy' } },
			},
		},
	])
	assert.deepEqual(
		[...earlier.refused].map(([name, why]) => `${name}: ${why.message}`),
		['first: It reads its part loopy, which is left out', 'loopy: It reads itself'],
	)
	// Through defaults as well as formulas: the default that closes the loop is refused, and its
	// part keeps none.
	const defaults = partsOf([
		{
			...base,
			parts: {
				near: { label: 'Near', type: '<length>', default: { part: 'far' } },
				far: { label: 'Far', type: '<length>', default: { part: 'near' } },
			},
		},
	])
	assert.deepEqual(
		[...defaults.refused].map(([name, why]) => `${name}: ${why.message}`),
		['far: It reads its part near, which reads it back'],
	)
	// A longer loop is named part by part.
	const three = partsOf([
		{
			...base,
			parts: {
				a: { label: 'A', type: '<length>', default: { part: 'b' } },
				b: { label: 'B', type: '<length>', default: { part: 'c' } },
				c: { label: 'C', type: '<length>', default: { part: 'a' } },
			},
		},
	])
	assert.deepEqual(
		[...three.refused].map(([name, why]) => `${name}: ${why.message}`),
		['c: It reads its part a, which reads b, which reads it back'],
	)
	assert.equal(
		defaults.parts.writeValue(
			defaults.themeOf.get(base.id),
			{ kind: 'property', name: 'width' },
			{ part: 'near' },
		).css,
		'var(--sfp-theme-base_near, var(--sfp-theme-base_far))',
	)
})

test('"first that\'s set" falls back through reads; anything else is a step, numbered in order', () => {
	const choice = { function: 'calc', args: [{ part: 'size' }, '*', 2] }
	assert.deepEqual(write({ firstSet: [choice, { part: 'size' }, choice, px(0)] }), {
		css: 'var(--sfp-theme-base--padding-top-1, var(--sfp-theme-base_size, var(--sfp-theme-base--padding-top-2, 0px)))',
		declarations: [
			['--sfp-theme-base--padding-top-1', 'calc(var(--sfp-theme-base_size) * 2)'],
			['--sfp-theme-base--padding-top-2', 'calc(var(--sfp-theme-base_size) * 2)'],
		],
		steps: ['--sfp-theme-base--padding-top-1', '--sfp-theme-base--padding-top-2'],
	})
	// A part's step follows the part's name; a spec part's, the class's.
	assert.equal(
		write({ firstSet: [choice, px(0)] }, { kind: 'part', whose: 'own', name: 'size' }).css,
		'var(--sfp-theme-base_size--1, 0px)',
	)
	assert.equal(
		write({ firstSet: [choice, px(0)] }, { kind: 'specPart', name: '--sf-padding' }).css,
		'var(--sfp-theme-base--sf-padding-1, 0px)',
	)
	// A colour token is written as a colour, so it's a step; a nested choice is its own choices.
	assert.equal(
		write({ firstSet: [{ token: '--sf-primary' }, { firstSet: [{ part: 'size' }, 'red'] }] })
			.css,
		'var(--sfp-theme-base--padding-top-1, var(--sfp-theme-base_size, red))',
	)
})

test("a code colour is its scheme's custom property, which each theme's scope holds", () => {
	assert.deepEqual(write({ codeColor: 'background' }), {
		css: 'var(--code-base00)',
		declarations: [],
		steps: [],
	})
	// In "first that's set" it's read as it is, falling back to what follows.
	assert.equal(
		write({ firstSet: [{ codeColor: 'background' }, { part: 'size' }] }).css,
		'var(--code-base00, var(--sfp-theme-base_size))',
	)
})

test("a step in a part's default is named for the default", () => {
	const withStep = partsOf([
		{
			...base,
			parts: {
				size: { label: 'Size', type: '<length>' },
				gap: {
					label: 'Gap',
					type: '<length>',
					default: {
						firstSet: [{ function: 'calc', args: [{ part: 'size' }, '/', 2] }, px(2)],
					},
				},
			},
		},
	])
	const written = withStep.parts.writeValue(
		withStep.themeOf.get(base.id),
		{ kind: 'property', name: 'gap' },
		{ part: 'gap' },
	)
	assert.deepEqual(written, {
		css: 'var(--sfp-theme-base_gap, var(--sfp-theme-base_gap--default-1, 2px))',
		declarations: [['--sfp-theme-base_gap--default-1', 'calc(var(--sfp-theme-base_size) / 2)']],
		steps: ['--sfp-theme-base_gap--default-1'],
	})
	// Registered once a piece that names it is kept, never before.
	const step =
		/@property --sfp-theme-base_gap--default-1 \{\n\tsyntax: '\*';\n\tinherits: false;\n\}/
	assert.doesNotMatch(withStep.parts.registrations(), step)
	withStep.parts.keep(written.steps)
	assert.match(withStep.parts.registrations(), step)
})

test("a cleared part is initial; a part not there, or a parent that isn't on, is refused", () => {
	assert.deepEqual(write(null, { kind: 'part', whose: 'own', name: 'size' }), {
		css: 'initial',
		declarations: [],
		steps: [],
	})
	assert.throws(
		() => write({ part: 'nothing' }),
		/^BuildRefusal: It reads its part nothing, which Base hasn't$/,
	)
	assert.throws(
		() => partsOf([child]),
		/^BuildRefusal: It reads a parent's part, but its parent isn't on$/,
	)
})

test("two themes' parts never share a name, whatever their classes and names", () => {
	const theme = (id, name, themeClass, part) => ({
		engines,
		id,
		name,
		class: themeClass,
		version: '1.0.0',
		parts: { [part]: { label: part, type: '<number>' } },
	})
	const first = theme('00000000-0000-4000-8000-000000000003', 'First', 'theme-a', 'b-c')
	const second = theme('00000000-0000-4000-8000-000000000004', 'Second', 'theme-a-b', 'c')
	const both = partsOf([first, second])
	const target = { kind: 'property', name: 'opacity' }
	const writeIn = (file, part) =>
		both.parts.writeValue(both.themeOf.get(file.id), target, { part }).css
	assert.equal(writeIn(first, 'b-c'), 'var(--sfp-theme-a_b-c)')
	assert.equal(writeIn(second, 'c'), 'var(--sfp-theme-a-b_c)')
	assert.equal(both.parts.keptByTheirBox().length, 2)
})

test('every part is registered once, passing down as it says', () => {
	const css = parts.registrations()
	assert.match(css, /@property --sfp-theme-base_tint \{\n\tsyntax: '\*';\n\tinherits: true;\n\}/)
	assert.match(css, /@property --sfp-theme-base_edge \{\n\tsyntax: '\*';\n\tinherits: false;\n\}/)
	assert.deepEqual(parts.passedDown(), ['--sfp-theme-base_tint'])
	assert.equal(parts.keptByTheirBox().length, 4)
})
