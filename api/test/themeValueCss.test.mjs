// From api/: pnpm test, which builds dist/ first. Every value Root and Dark set is written as CSS
// that parses, and fits its property's grammar where it reads nothing; each kind of piece is
// written as the plan says.
import { lexer, parse } from '@eslint/css-tree'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cssOfThemeValue, cssOfTokenValue } from '../dist/domain/css/themeValueCss.js'
import { dark, root, settingValues } from './themeFiles.mjs'

// Reads written plainly, and each written read counted, so a value that reads nothing is known.
function countingWriters() {
	const counted = { reads: 0 }
	const as = (css) => {
		counted.reads += 1
		return css
	}
	return {
		counted,
		writers: {
			token: ({ token, role }) => as(`var(${token}${role ? `-${role}` : ''})`),
			part: (name) => as(`var(--part-${name})`),
			parentPart: (name) => as(`var(--parent-part-${name})`),
			specPart: (name) => as(`var(${name})`),
			codeColor: (meaning) => as(`var(--code-${meaning})`),
			firstSet: (choices) =>
				as(
					`var(--first-set, ${choices.map((choice) => cssOfThemeValue(choice, writers)).join(', ')})`,
				),
		},
	}
}
const { writers } = countingWriters()

const parseErrors = (css) => {
	const errors = []
	parse(css, { context: 'value', onParseError: (error) => errors.push(error.message) })
	return errors
}

// Values checked against their property's grammar, over both themes: Dark's all read something.
let matched = 0
for (const [name, file] of [
	['Root', root],
	['Dark', dark],
])
	test(`every value ${name} sets is written as CSS that parses`, () => {
		for (const { at, value, property } of settingValues(file)) {
			if (value === null) continue
			const { counted, writers } = countingWriters()
			const css = at.startsWith('token ')
				? cssOfTokenValue(value, writers)
				: cssOfThemeValue(value, writers)
			assert.deepEqual(parseErrors(css), [], `${at}: ${css}`)
			assert.doesNotMatch(css, /\d\.\d{6,}/, `${at}: arithmetic's error left in ${css}`)
			if (property && counted.reads === 0) {
				const { error } = lexer.matchProperty(property, css)
				assert.equal(
					error,
					null,
					`${at}: ${css} doesn't fit ${property}: ${error?.message}`,
				)
				matched += 1
			}
		}
	})
test('some values are checked against their property', () => assert.ok(matched > 0))

const write = (value) => cssOfThemeValue(value, writers)

test('numbers, units, keywords and separators', () => {
	assert.equal(write(0.5), '0.5')
	assert.equal(write({ value: 8, unit: 'px' }), '8px')
	assert.equal(write({ value: -0.125, unit: 'rem' }), '-0.125rem')
	assert.equal(write('transparent'), 'transparent')
	assert.equal(write(['a', ',', 'b', ',', 'c']), 'a, b, c')
	assert.equal(write([1, '/', 2, '+', 3, '-', 4, '*', 5]), '1 / 2 + 3 - 4 * 5')
})

test('functions and brackets', () => {
	assert.equal(
		write({
			function: 'calc',
			args: [{ group: [{ value: 1, unit: 'rem' }, '+', { value: 2, unit: 'px' }] }, '*', 2],
		}),
		'calc((1rem + 2px) * 2)',
	)
	assert.equal(
		write({ function: 'translateY', args: [{ value: -1, unit: 'px' }] }),
		'translateY(-1px)',
	)
})

test('colours, by their space', () => {
	const colour = (colorSpace, components, alpha = 1) => write({ colorSpace, components, alpha })
	assert.equal(colour('srgb', [1, 0.6, 0]), 'rgb(255 153 0)')
	assert.equal(colour('srgb', [0, 0, 0], 0.12), 'rgb(0 0 0 / 0.12)')
	assert.equal(colour('srgb', ['none', 0.2, 1]), 'rgb(none 51 255)')
	assert.equal(colour('oklch', [0.7, 0.1, 250], 0.5), 'oklch(0.7 0.1 250 / 0.5)')
	assert.equal(colour('hsl', [120, 50, 40]), 'hsl(120 50 40)')
	assert.equal(colour('display-p3', [1, 0, 0]), 'color(display-p3 1 0 0)')
	assert.equal(colour('xyz-d65', [0.2, 0.3, 0.4], 0.8), 'color(xyz-d65 0.2 0.3 0.4 / 0.8)')
})

test("text is a CSS string that can't be closed early", () => {
	assert.equal(write({ text: 'Source Sans Pro' }), '"Source Sans Pro"')
	assert.equal(write({ text: '' }), '""')
	assert.equal(write({ text: 'a"b\\c' }), '"a\\"b\\\\c"')
	assert.equal(write({ text: 'line\nnext\u007f' }), '"line\\a next\\7f "')
	assert.equal(write({ text: 'nul\u0000' }), '"nul�"')
	const closing = '"; } body { display: none'
	const css = write({ text: closing })
	assert.deepEqual(parseErrors(css), [])
	assert.equal(parse(css, { context: 'value' }).children.first.value, closing)
})

test('reads and "first that\'s set" are written by the caller', () => {
	assert.equal(
		write({
			function: 'rgb',
			args: [
				'from',
				{ token: '--sf-primary' },
				'r',
				'g',
				'b',
				'/',
				{ part: 'fill-alpha' },
			],
		}),
		'rgb(from var(--sf-primary) r g b / var(--part-fill-alpha))',
	)
	assert.equal(write({ parentPart: 'tint' }), 'var(--parent-part-tint)')
	assert.equal(write({ specPart: '--sf-divider' }), 'var(--sf-divider)')
	assert.equal(write({ codeColor: 'background' }), 'var(--code-background)')
	assert.equal(
		write({ firstSet: [{ part: 'fill' }, 'transparent'] }),
		'var(--first-set, var(--part-fill), transparent)',
	)
})

test('a shadow token is written whole, several joined by commas', () => {
	const px = (value) => ({ value, unit: 'px' })
	const shadow = {
		color: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.1 },
		offsetX: 0,
		offsetY: px(1),
		blur: px(2),
		spread: 0,
	}
	assert.equal(cssOfTokenValue(shadow, writers), '0 1px 2px 0 rgb(0 0 0 / 0.1)')
	assert.equal(
		cssOfTokenValue([shadow, { ...shadow, inset: true }], writers),
		'0 1px 2px 0 rgb(0 0 0 / 0.1), inset 0 1px 2px 0 rgb(0 0 0 / 0.1)',
	)
	assert.equal(cssOfTokenValue({ value: 4, unit: 'px' }, writers), '4px')
})
