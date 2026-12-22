// From api/: pnpm test, which builds dist/ first. A sample of a CSS type stands for a read of it when
// a value is matched against a grammar (T-216's Values): each sample made must fit its own type.
import { lexer } from '@eslint/css-tree'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CSS_TYPE_NAMES } from '../dist/domain/themeValues.js'
import { canMatchAgainst, SAMPLES_IN_WORDS, samplesOfType } from '../dist/domain/valueSamples.js'

const fits = (type, value) => lexer.match(type, value).matched !== null

test("the samples' table holds every type css-tree defines in words, and only types it has", () => {
	const inWords = Object.entries(lexer.types)
		.filter(([name, { syntax }]) => syntax === null && !name.startsWith('-'))
		.map(([name]) => name)
		.filter((name) => canMatchAgainst(`<${name}>`))
	const tabled = Object.keys(SAMPLES_IN_WORDS)
	assert.deepEqual(
		inWords.filter((name) => !tabled.includes(name)),
		[],
	)
	assert.deepEqual(
		tabled.filter((name) => !lexer.types[name]),
		[],
	)
})

test("each of the table's samples fits its own type, the number's every range Root's parts use", () => {
	for (const [name, inWords] of Object.entries(SAMPLES_IN_WORDS)) {
		const samples = samplesOfType(`<${name}>`)
		assert.equal(samples?.length, inWords === null ? undefined : 1, `<${name}>`)
		for (const sample of samples ?? [])
			assert.ok(fits(`<${name}>`, sample), `<${name}>: ${sample}`)
	}
	assert.equal(samplesOfType('<whitespace-token>'), undefined)
	for (const type of ['<number [0,1]>', '<integer [0,1]>', '<number [0,∞]>'])
		assert.deepEqual(samplesOfType(type), ['1'])
	// A font weight is a number from 1 to 1000.
	assert.ok(lexer.matchProperty('font-weight', samplesOfType('<number>')[0]).matched)
})

// Each one a part's type may name; a type combining them (`<length>#`, `<color> | none`) is the
// next test's.
test('each sample made from a syntax fits its own type, for every type and property a part may name', () => {
	const misfits = []
	let made = 0
	for (const type of CSS_TYPE_NAMES.filter(canMatchAgainst))
		for (const sample of samplesOfType(type) ?? []) {
			made++
			if (!fits(type, sample)) misfits.push(`${type}: ${sample}`)
		}
	assert.deepEqual(misfits, [])
	assert.ok(made > 1000)
})

test('one sample for each top-level alternative, and two items for a list type', () => {
	assert.deepEqual(samplesOfType('<color> | none'), ['red', 'none'])
	assert.deepEqual(samplesOfType('<length>#'), ['0px , 0px'])
	assert.deepEqual(samplesOfType('<length>+'), ['0px 0px'])
	// A theme's value is never empty, so neither is a sample.
	assert.deepEqual(samplesOfType('<length>?'), ['0px'])
	assert.deepEqual(samplesOfType('none | [<length> <color>?]?'), ['none', '0px'])
	assert.deepEqual(samplesOfType('<shadow>'), ['0px 0px'])
	// A type naming a list property means one item of it (CSS Values 4, "Property value ranges").
	assert.deepEqual(samplesOfType("<'font-family'>"), ['"a"'])
	assert.deepEqual(samplesOfType("<'font-family'>#"), ['"a" , "a"'])
	// A comma next to an item left out goes with it.
	assert.ok(fits('<rgb()>', samplesOfType('<rgb()>')[0]))
})

test("a type that isn't CSS's notation, or names what css-tree hasn't, gets no sample", () => {
	assert.equal(samplesOfType('<colour>'), undefined)
	assert.equal(samplesOfType("<'colour'>"), undefined)
	assert.equal(samplesOfType('<<'), undefined)
	assert.equal(canMatchAgainst('<color> | <colour>'), false)
})
