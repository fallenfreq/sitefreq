// From the root: node --test 'test/*.test.mjs'
import { checkExample } from '@sitefreq/shared/validator/test/checkExample'
import { layerOrder, readCssExample } from '@sitefreq/shared/validator/test/readCssExample'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { fromCheckout, listed, loadSpec, pages } from './themeDocs.mjs'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const SPEC = await loadSpec(ROOT)
// The platform's validator, which builds each of the spec's rules.
const { RULES } = await fromCheckout(ROOT, '@sitefreq/shared/validator/rules')

// Which rules read elements and which read CSS: the rules page's two lists say, in that order.
const [elementNames, cssNames] = listed(
	readFileSync(ROOT + 'docs/design-system/reference/validator-rules.md', 'utf8'),
	'rule',
)
const rulesNamed = (names) => names.map((name) => RULES.find((rule) => rule.name === name))

// A docs example is a fenced `html` block. One that shows what not to do is fenced
// `html incorrect`, as ESLint marks its rule docs' examples.
const EXAMPLE = /^```html( incorrect)?\n([\s\S]*?)^```$/gm

function examples(markdown) {
	return [...markdown.matchAll(EXAMPLE)].map((found) => ({
		incorrect: Boolean(found[1]),
		html: found[2],
		line: markdown.slice(0, found.index).split('\n').length,
	}))
}

test('the rules page lists element rules, then CSS rules, each a rule that exists', () => {
	assert.ok(elementNames?.length && cssNames?.length)
	assert.ok([...rulesNamed(elementNames), ...rulesNamed(cssNames)].every(Boolean))
})

test('a docs example is a fenced html block, and one marked incorrect says so', () => {
	const markdown = '# A page\n\n```html\n<p>One</p>\n```\n\n```html incorrect\n<p>Two</p>\n```\n'
	assert.deepEqual(examples(markdown), [
		{ incorrect: false, html: '<p>One</p>\n', line: 3 },
		{ incorrect: true, html: '<p>Two</p>\n', line: 7 },
	])
})

test("an example's HTML meets the element rules, and each element's own style the CSS rules", () => {
	const html =
		'<div class="sl-inset"><div class="sl-center sl-bleed"><p style="color: red">x</p></div></div>'
	assert.deepEqual(checkExample(html, rulesNamed(elementNames), rulesNamed(cssNames)), [
		'no-bleeding-center',
		'prefer-theme-color',
	])
})

// The validator holds the docs' examples to the rules they explain, so an example can't drift
// from them: one breaks no rule, and one marked incorrect breaks at least one.
test("every docs example keeps the validator's rules, and every incorrect one breaks one", () => {
	const wrong = []
	for (const page of pages(ROOT))
		for (const { incorrect, html, line } of examples(readFileSync(ROOT + page, 'utf8'))) {
			const broken = checkExample(html, rulesNamed(elementNames), rulesNamed(cssNames))
			if (incorrect && !broken.length)
				wrong.push(`${page}:${line}: marked incorrect, breaks no rule`)
			if (!incorrect && broken.length)
				wrong.push(`${page}:${line}: breaks ${broken.join(', ')}`)
		}
	assert.deepEqual(wrong, [])
})

// A CSS example is any fenced `css` block: a stylesheet, or declarations without their rule. Read
// as the docs write them, three backticks at a line's start; an indented or `~~~` fence isn't one.
const CSS_EXAMPLE = /^```css(?:[ \t].*)?\n([\s\S]*?)^```$/gm

function cssExamples(markdown) {
	return [...markdown.matchAll(CSS_EXAMPLE)].map((found) => ({
		css: found[1],
		line: markdown.slice(0, found.index).split('\n').length,
	}))
}

// The names an example may use, each from the spec's data: the tokens in full, the pair
// properties and the layout channels (shared/), the classes and those the tokens make, and the
// layer order as the app's stylesheet declares it, plain CSS that can import no list. A theme's
// own classes are its to name.
const SPEC_CUSTOM_PROPERTIES = new Set([
	...SPEC.tokensInFull.map(({ name }) => name),
	...SPEC.pairProperties,
	...SPEC.lists.find(({ name }) => name === 'CHANNELS').items,
])
const CLASSES = new Set([...SPEC.classes, ...SPEC.madeClasses].map(({ name }) => name))
const LAYERS = new Set(layerOrder(readFileSync(ROOT + 'client/src/assets/main.css', 'utf8')))

// What an example names that the spec hasn't: an `--sf-` custom property, a class but a theme's
// (`theme-`), a cascade layer. `--sfx-` parts are the spec pages' own guard's (themeDocs.mjs).
function unknownNames({ properties, classes, layers }) {
	return [
		...properties.filter(
			(name) => name.startsWith('--sf-') && !SPEC_CUSTOM_PROPERTIES.has(name),
		),
		...classes.filter((name) => !name.startsWith('theme-') && !CLASSES.has(name)),
		...layers.filter((name) => !LAYERS.has(name)),
	]
}

test('a CSS example is a fenced css block, of a stylesheet or of declarations', () => {
	const markdown = '# A page\n\n```css\n@layer a, b;\n```\n\n```css\ncolor: red;\n```\n'
	assert.deepEqual(cssExamples(markdown), [
		{ css: '@layer a, b;\n', line: 3 },
		{ css: 'color: red;\n', line: 7 },
	])
})

test("a CSS example's names are read from its rules, and one that doesn't parse says where", () => {
	const css =
		'@layer sf-bundle, sf-made-up;\n@layer sf-state {\n\t@scope (.theme-x) {\n\t\t.sf-on-hover:is(.sf-nope) {\n\t\t\t--sf-gap: var(--sf-spacing-md, var(--sf-not-a-token));\n\t\t}\n\t}\n}\n'
	const read = readCssExample(css)
	assert.deepEqual(read, {
		errors: [],
		properties: ['--sf-gap', '--sf-spacing-md', '--sf-not-a-token'],
		classes: ['theme-x', 'sf-on-hover', 'sf-nope'],
		layers: ['sf-bundle', 'sf-made-up', 'sf-state'],
	})
	assert.deepEqual(unknownNames(read), ['--sf-not-a-token', 'sf-nope', 'sf-made-up'])
	assert.deepEqual(readCssExample('color: red;\n--sf-gap: 1px;').errors, [])
	assert.deepEqual(readCssExample('.a {\n\tcolor: red;\n}\n.b {{ x }').errors, [
		{ message: 'Identifier is expected', line: 4 },
		{ message: 'A block has no closing }', line: 1 },
	])
	// A missing `}`, which css-tree closes itself; a var() without `--`; and declarations beside a
	// rule, which only a stylesheet holds.
	const errorsOf = (css) => readCssExample(css).errors.map(({ message }) => message)
	assert.deepEqual(errorsOf('@layer x {\n\t.a {\n\t\tcolor: red;\n\t.b {\n\t}\n}\n'), [
		'A block has no closing }',
	])
	assert.deepEqual(errorsOf('.a {\n\tcolor: rgb(var(sf-primary-5));\n}\n'), [
		'var() names no custom property',
	])
	assert.deepEqual(errorsOf('--sf-primary: 1 2 3;\n.sf-depth-1 {\n\tbox-shadow: none;\n}\n'), [
		'Identifier is expected',
	])
	assert.deepEqual(layerOrder('/* order */\n@layer a, b;\n@layer c {\n}\n'), ['a', 'b'])
})

// A CSS example is held to the spec it shows: it parses, and names only tokens, classes and
// cascade layers that exist, so a renamed one can't linger in the docs.
test('every docs CSS example parses and names only what the spec has', () => {
	const wrong = []
	for (const page of pages(ROOT))
		for (const { css, line } of cssExamples(readFileSync(ROOT + page, 'utf8'))) {
			const read = readCssExample(css)
			for (const error of read.errors)
				wrong.push(`${page}:${line + error.line}: doesn't parse: ${error.message}`)
			const unknown = unknownNames(read)
			if (unknown.length) wrong.push(`${page}:${line}: the spec hasn't ${unknown.join(', ')}`)
		}
	assert.deepEqual(wrong, [])
})
