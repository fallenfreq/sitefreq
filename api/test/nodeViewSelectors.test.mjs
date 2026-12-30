// From api/: node --test 'test/*.test.mjs'  (Node 24 loads the .ts helper as it is)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { throughNodeViews } from '../src/domain/css/nodeViewSelectors.ts'

const ASIDE =
	'.sl-stack, .sl-cluster, .sl-columns, .sl-row, .sl-split, .sl-grid, .sl-inset, .sl-cover'
const map = (s) => throughNodeViews(s, ASIDE)

const C = ':where([data-node-view-content])'

test('selectors with nothing to cross stay as written', () => {
	for (const s of [
		'.sf-depth-1',
		'button.sf-x:hover',
		'table th',
		'input:is([type="checkbox"], [type="radio"])',
		'.sl-scroll-y:has(.sl-pin-top):has(.sl-pin-bottom)',
		'a.sf-link::after',
		'a:where(p *, li *, td *, blockquote *)', // a link inside running text (seed)
		'.sl-pin-top::after',
		':where(.page-document) .sl-hide-below-md',
		':not(.x)',
		'.a:not(.b:first-child)',
		'.a:where(.b :first-child)',
	])
		assert.equal(map(s), s)
})

test('a child combinator reaches the blocks in a content box', () => {
	assert.equal(map('.sl-inset > *'), `:is(.sl-inset, .sl-inset > ${C}) > *`)
	assert.equal(
		map('.sl-inset > .sl-bleed.sl-inset'),
		`:is(.sl-inset, .sl-inset > ${C}) > .sl-bleed.sl-inset`,
	)
	assert.equal(map('.x > :not(:first-child)'), `:is(.x, .x > ${C}) > :not(:first-child)`)
})

test("in a layout, a content box's first block follows the component's own parts", () => {
	const q = `:is(.sf-divide-y, .sf-divide-y > ${C})`
	assert.equal(
		map('.sf-divide-y > * + *'),
		`${q} > * + *, .sf-divide-y:where(${ASIDE}) > * + ${C} > :where(:first-child)`,
	)
	// Without stepAside, only the first.
	assert.equal(throughNodeViews('.sf-divide-y > * + *'), `${q} > * + *`)
})

test('given what counts as shown, "after any block" starts from a shown block', () => {
	const shown = ':not(.sl-hide-below-md)'
	const inFlow = ':not(.sl-over)'
	const after = (s) => throughNodeViews(s, ASIDE, shown, '', inFlow)
	const q = `:is(.sf-divide-y, .sf-divide-y > ${C})`
	const from = `:where(${shown})`
	const to = `:where(${inFlow})`
	assert.equal(
		after('.sf-divide-y > * + *'),
		`${q} > ${from} ~ ${to}, .sf-divide-y:where(${ASIDE}) > ${from} ~ ${C} > ${to}`,
	)
	assert.equal(after('.x > * ~ p'), map(`.x > ${from} ~ p${to}`))
	// Without inFlow, any later block.
	assert.equal(throughNodeViews('.x > * ~ p', ASIDE, shown), map(`.x > ${from} ~ p`))
	for (const alternative of splitList(after('.sf-divide-y > * + *')))
		assert.deepEqual(specificity(alternative), specificity('.sf-divide-y > * + *'), alternative)
	// Only from any block, and not inside :has().
	for (const s of ['h2 + p', '.x > .a + *', '.x:has(> * + .y)', '.x > *::before'])
		assert.equal(after(s), map(s), s)
})

test('given from, the element it starts from must match it, and a block in its :has() needn’t', () => {
	const from = ':where(.f)'
	const written = (selector) => throughNodeViews(selector, ASIDE, '', '', '', from)
	const divided = written('.sf-divide-y > * + *')
	assert.ok(divided.includes(`.sf-divide-y${from}`))
	assert.equal(divided.replaceAll(`.sf-divide-y${from}`, '').includes('.sf-divide-y'), false)
	assert.equal(written('.x'), `.x${from}`)
	assert.ok(written('.x:has(> .y) > p').includes(`)${from}`))
})

test('given only, every element found must match it too', () => {
	const only = ':where(.o)'
	const found = splitList(throughNodeViews('.sf-divide-y > * + *::before', ASIDE, '', only))
	assert.equal(found.length, 2)
	for (const s of found) assert.ok(s.endsWith(`${only}::before`), s)
	assert.equal(
		throughNodeViews('.x:has(> .y) > p', ASIDE, '', only),
		map('.x:has(> .y) > p').replace(/ > p$/, ` > p${only}`),
	)
	// CSS 2's one-colon pseudo-elements stay last, as the browser would drop `:before:where(…)`.
	for (const s of splitList(throughNodeViews('.sf-divide-y > * + *:before', ASIDE, '', only)))
		assert.ok(s.endsWith(`${only}:before`), s)
})

test(':has() lists each way a child can sit', () => {
	assert.equal(
		map('.sl-scroll-frame:has(> .sl-scroll-x)::after'),
		`.sl-scroll-frame:has(> .sl-scroll-x, > ${C} > .sl-scroll-x)::after`,
	)
})

test('selectors that cannot be mapped faithfully throw', () => {
	for (const s of [
		'.a:has(.b:has(.c))', // nested :has() — the browser drops the whole rule
		'.a:has(+ .b)', // a :has() starting with a sibling combinator
		'.a:not(.b > .c)', // a child combinator inside :not()
		'.a:is(.b:has(.c))', // :has() inside :is()
		'[data-node-view-wrapper] > .x', // already written for node views
		'> .a', // a leading combinator
		'.a >', // a trailing combinator
		'.a::after .b', // a pseudo-element before the last compound selector
		'.a, ', // an empty selector
	])
		assert.throws(() => map(s), /throughNodeViews/, s)
})

// Every alternative keeps the specificity the selector was written with.
test('specificities are unchanged', () => {
	for (const s of [
		'.sf-divide-y > * + *',
		'.sf-divide-x > * + *',
		'.sl-scroll-frame:has(> .sl-scroll-x)::after',
		'.sl-scroll-frame:has(> .sl-scroll-x.sf-is-overflow-right .sl-pin-right)::after',
		'.sl-inset > *',
		'.sl-inset > .sl-bleed.sl-inset',
		'.sl-cluster.sl-scroll-x > *',
		'.sl-object-cover > img:only-child',
		'tr:last-child td',
		'.x > :not(:first-child)',
		'.a + .b',
		'.a > .b ~ p:nth-child(2n+1)',
		'.a .b > .c',
		'div.x > .y:hover',
	]) {
		const want = specificity(s)
		for (const alternative of splitList(map(s)))
			assert.deepEqual(specificity(alternative), want, `${s}\n  → ${alternative}`)
	}
})

// ─── A small specificity calculator (selectors level 4) ──────────────────

function specificity(selector) {
	return splitList(selector)
		.map(complexSpecificity)
		.reduce((a, b) => (compare(a, b) >= 0 ? a : b))
}

function complexSpecificity(text) {
	const s = [0, 0, 0]
	let i = 0
	while (i < text.length) {
		const ch = text[i]
		if (ch === '#') {
			s[0]++
			i = ident(text, i + 1)
		} else if (ch === '.') {
			s[1]++
			i = ident(text, i + 1)
		} else if (ch === '[') {
			s[1]++
			i = close(text, i)
		} else if (ch === ':' && text[i + 1] === ':') {
			s[2]++
			i = ident(text, i + 2)
			if (text[i] === '(') i = close(text, i)
		} else if (ch === ':') {
			const end = ident(text, i + 1)
			const name = text.slice(i + 1, end).toLowerCase()
			i = end
			if (text[i] === '(') {
				const after = close(text, i)
				const argument = text.slice(i + 1, after - 1)
				i = after
				if (name === 'where') continue
				if (['is', 'not', 'has', 'matches'].includes(name)) {
					const inner = specificity(
						argument.replace(/^\s*[>+~]/, '').replace(/,\s*[>+~]/g, ','),
					)
					for (const k of [0, 1, 2]) s[k] += inner[k]
					continue
				}
				if (/^nth-/.test(name) && /\bof\b/.test(argument))
					throw new Error('nth of S not handled')
			}
			s[1]++
		} else if (/[a-z]/i.test(ch)) {
			s[2]++
			i = ident(text, i)
		} else i++
	}
	return s
}

function compare(a, b) {
	return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}

function ident(text, i) {
	while (i < text.length && /[\w-]/.test(text[i])) i++
	return i
}

function close(text, i) {
	const open = text[i]
	const shut = open === '(' ? ')' : ']'
	let depth = 0
	for (; i < text.length; i++) {
		if (text[i] === '"' || text[i] === "'") i = text.indexOf(text[i], i + 1)
		else if (text[i] === open) depth++
		else if (text[i] === shut && --depth === 0) return i + 1
	}
	throw new Error(`unclosed ${open}`)
}

function splitList(text) {
	const out = []
	let depth = 0
	let start = 0
	for (let i = 0; i < text.length; i++) {
		const ch = text[i]
		if (ch === '"' || ch === "'") i = text.indexOf(ch, i + 1)
		else if (ch === '(' || ch === '[') depth++
		else if (ch === ')' || ch === ']') depth--
		else if (ch === ',' && depth === 0) {
			out.push(text.slice(start, i).trim())
			start = i + 1
		}
	}
	out.push(text.slice(start).trim())
	return out
}
