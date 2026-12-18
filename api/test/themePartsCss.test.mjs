// From api/: pnpm test, which builds dist/ first. Parts as the stylesheet writes them: every value
// Root and Dark set parses and reads only what is registered, written or the spec's; and reads,
// defaults, theme-wide values, formulas and steps are written as T-190's plan says.
import { parse } from '@eslint/css-tree'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ThemePartsCss } from '../dist/domain/css/themePartsCss.js'
import { dark, root } from './themeFiles.mjs'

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
	const parts = new ThemePartsCss([root, dark])
	const written = []
	for (const file of [root, dark])
		for (const { at, target, value } of settings(file)) {
			const { css, declarations } = parts.writeValue(file, target, value)
			parses(css, at)
			for (const [name, declared] of declarations) parses(declared, `${at}, ${name}`)
			written.push(css, ...declarations.map(([, declared]) => declared))
		}
	const themeWide = parts.themeWideDeclarations(dark)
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
	format: 1,
	id: '00000000-0000-4000-8000-000000000001',
	name: 'Base',
	class: 'theme-base',
	version: '1',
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
	format: 1,
	id: '00000000-0000-4000-8000-000000000002',
	name: 'Child',
	class: 'theme-child',
	version: '1',
	parent: base.id,
	parentParts: { tint: { value: { token: '--sf-surface-1' } } },
}
const parts = new ThemePartsCss([base, child])
const write = (value, target = { kind: 'property', name: 'padding-top' }, file = base) =>
	parts.writeValue(file, target, value)

test("a read falls back to the part's default, written in full where it's read", () => {
	assert.deepEqual(write({ part: 'edge' }), {
		css: 'var(--sfp-theme-base_edge, 1px)',
		declarations: [],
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
	assert.deepEqual(parts.themeWideDeclarations(child), [
		['--sfp-theme-base_tint--theme-wide', 'rgb(var(--sf-surface-1))'],
	])
	assert.deepEqual(parts.themeWideDeclarations(base), [])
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
	})
	const loop = new ThemePartsCss([
		{
			...base,
			parts: { self: { label: 'Self', type: '<length>', formula: { part: 'self' } } },
		},
	])
	assert.throws(
		() => loop.writeValue(base, { kind: 'property', name: 'width' }, { part: 'self' }),
		/part self reads itself/,
	)
	// Through defaults as well as formulas.
	const defaults = new ThemePartsCss([
		{
			...base,
			parts: {
				near: { label: 'Near', type: '<length>', default: { part: 'far' } },
				far: { label: 'Far', type: '<length>', default: { part: 'near' } },
			},
		},
	])
	assert.throws(
		() => defaults.writeValue(base, { kind: 'property', name: 'width' }, { part: 'near' }),
		/^ValidationError: Base's part near reads itself$/,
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

test("a step in a part's default is named for the default", () => {
	const withStep = new ThemePartsCss([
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
	assert.deepEqual(
		withStep.writeValue(base, { kind: 'property', name: 'gap' }, { part: 'gap' }),
		{
			css: 'var(--sfp-theme-base_gap, var(--sfp-theme-base_gap--default-1, 2px))',
			declarations: [
				['--sfp-theme-base_gap--default-1', 'calc(var(--sfp-theme-base_size) / 2)'],
			],
		},
	)
	assert.match(
		withStep.registrations(),
		/@property --sfp-theme-base_gap--default-1 \{\n\tsyntax: '\*';\n\tinherits: false;\n\}/,
	)
})

test('a cleared part is initial; a part not there, or a parent not enabled, is refused', () => {
	assert.deepEqual(write(null, { kind: 'part', whose: 'own', name: 'size' }), {
		css: 'initial',
		declarations: [],
	})
	assert.throws(
		() => write({ part: 'nothing' }),
		/Base reads its part nothing, which Base hasn't/,
	)
	assert.throws(
		() => new ThemePartsCss([child]),
		/Child reads a parent's part, but its parent isn't enabled/,
	)
})

test("two themes' parts never share a name, whatever their classes and names", () => {
	const theme = (id, name, themeClass, part) => ({
		format: 1,
		id,
		name,
		class: themeClass,
		version: '1',
		parts: { [part]: { label: part, type: '<number>' } },
	})
	const first = theme('00000000-0000-4000-8000-000000000003', 'First', 'theme-a', 'b-c')
	const second = theme('00000000-0000-4000-8000-000000000004', 'Second', 'theme-a-b', 'c')
	const both = new ThemePartsCss([first, second])
	const target = { kind: 'property', name: 'opacity' }
	assert.equal(both.writeValue(first, target, { part: 'b-c' }).css, 'var(--sfp-theme-a_b-c)')
	assert.equal(both.writeValue(second, target, { part: 'c' }).css, 'var(--sfp-theme-a-b_c)')
	assert.equal(both.keptByTheirBox().length, 2)
})

test('every part is registered once, passing down as it says', () => {
	const css = parts.registrations()
	assert.match(css, /@property --sfp-theme-base_tint \{\n\tsyntax: '\*';\n\tinherits: true;\n\}/)
	assert.match(css, /@property --sfp-theme-base_edge \{\n\tsyntax: '\*';\n\tinherits: false;\n\}/)
	assert.deepEqual(parts.passedDown(), ['--sfp-theme-base_tint'])
	assert.equal(parts.keptByTheirBox().length, 4)
})
