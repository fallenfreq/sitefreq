// From api/: pnpm test, which builds dist/ first. A theme's tokens as the stylesheet writes them:
// colour tokens bare, shadow tokens whole and by piece, token reads by kind; and the token list the
// editor's pickers read, the first enabled theme's value winning.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { byTokenName, cssOfTokenRead, writeToken } from '../dist/domain/css/themeTokensCss.js'
import { enabledTokensOf } from '../dist/domain/themeTokens.js'
import { dark, root } from './themeFiles.mjs'

// What tokens write, as a theme's token block holds them.
const declarationsOf = (tokens) =>
	Object.entries(tokens)
		.flatMap(([name, { value }]) => writeToken(name, value).declarations)
		.toSorted(byTokenName)
const declared = (tokens) => Object.fromEntries(declarationsOf(tokens))
const srgb = (components, alpha = 1) => ({ colorSpace: 'srgb', components, alpha })

test('a colour token is bare "r g b", or another colour token', () => {
	assert.deepEqual(
		declared({
			'--sf-primary-4': { value: srgb([1, 0.6, 0]) },
			'--sf-primary': { value: { token: '--sf-primary-4' } },
		}),
		{ '--sf-primary': 'var(--sf-primary-4)', '--sf-primary-4': '255 153 0' },
	)
})

test('a colour token holding anything else is refused until whole colours', () => {
	for (const value of [
		srgb([0, 0, 0], 0.5),
		{ colorSpace: 'oklch', components: [0.7, 0.1, 250], alpha: 1 },
		{ token: '--sf-text-xl' },
		'transparent',
	])
		assert.throws(
			() => declared({ '--sf-primary': { value } }),
			/^BuildRefusal: A colour token holds an sRGB colour at full alpha/,
		)
})

test('a read of a colour token is a colour, of a role its own name, of others the token', () => {
	assert.equal(cssOfTokenRead({ token: '--sf-primary' }), 'rgb(var(--sf-primary))')
	assert.equal(cssOfTokenRead({ token: '--sf-text-xl' }), 'var(--sf-text-xl)')
	assert.equal(
		cssOfTokenRead({ token: '--sf-shadow-md', role: 'color' }),
		'var(--sf-shadow-md-color)',
	)
})

test('a shadow token is written whole and by piece, every piece each time', () => {
	const px = (value) => ({ value, unit: 'px' })
	const shadow = {
		color: srgb([0, 0, 0], 0.1),
		offsetX: 0,
		offsetY: px(2),
		blur: px(8),
		spread: 0,
	}
	// Not inset: its inset is cleared, so an outer theme's inset doesn't pass down.
	assert.deepEqual(declared({ '--sf-shadow-md': { value: shadow } }), {
		'--sf-shadow-md': '0 2px 8px 0 rgb(0 0 0 / 0.1)',
		'--sf-shadow-md-offsetX': '0',
		'--sf-shadow-md-offsetY': '2px',
		'--sf-shadow-md-blur': '8px',
		'--sf-shadow-md-spread': '0',
		'--sf-shadow-md-color': 'rgb(0 0 0 / 0.1)',
		'--sf-shadow-md-inset': 'initial',
	})
	assert.equal(
		declared({ '--sf-shadow-md': { value: { ...shadow, inset: true } } })[
			'--sf-shadow-md-inset'
		],
		'inset',
	)
	// A list has no pieces of its own: each is cleared.
	const listed = declared({ '--sf-shadow-md': { value: [shadow, { ...shadow, inset: true }] } })
	for (const piece of ['offsetX', 'offsetY', 'blur', 'spread', 'color', 'inset'])
		assert.equal(listed[`--sf-shadow-md-${piece}`], 'initial')
})

test('a token reads only tokens', () => {
	assert.throws(
		() => declared({ '--sf-text-xl': { value: { part: 'fill' } } }),
		/^BuildRefusal: It reads something other than a token$/,
	)
	assert.throws(
		() => declared({ '--sf-text-xl': { value: { codeColor: 'background' } } }),
		/^BuildRefusal: It reads something other than a token$/,
	)
})

test('the token list: one a name, the first enabled theme giving its value, roles left out', () => {
	const tokens = enabledTokensOf([dark, root].map((file) => declarationsOf(file.tokens)))
	const byName = new Map(tokens.map((token) => [token.name, token]))
	assert.equal(byName.size, tokens.length)
	assert.ok(!byName.has('--sf-shadow-md-color'))
	assert.equal(byName.get('--sf-shadow-md')?.kind, 'shadow')
	for (const [name, { value }] of Object.entries(dark.tokens))
		assert.ok(byName.has(name) && value !== undefined, name)
	const darkSurface = declarationsOf(dark.tokens).find(([name]) => name === '--sf-surface-0')
	assert.ok(darkSurface, 'Dark sets --sf-surface-0')
	assert.equal(byName.get('--sf-surface-0')?.value, darkSurface[1])
	assert.equal(byName.get('--sf-surface-0')?.kind, 'color-triplet')
})
