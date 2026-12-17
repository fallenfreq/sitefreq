// From api/: pnpm test, which builds dist/ first: the domain is read from it.
// Each list the seed writes against its source in code: the same entries, both ways. The lists are
// made from those sources, so what this proves is the writing: that every row survives the inserts
// split to D1's limit on bound values (insertsOf, which settings go through too) and the wipe.
import { ELEMENTS_WITH_A_THEME_LOOK, GENERIC_BOXES } from '@sitefreq/design-system/elements'
import { SPEC_PARTS, THEME_PROPERTIES } from '@sitefreq/design-system/themeProperties'
import { TOKENS_IN_FULL } from '@sitefreq/design-system/tokens'
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { seed } from '../dist/domain/seed.js'
import {
	classPseudoClasses,
	classVocabulary,
	cssProperties,
	designTokens,
	specParts,
	themeElements,
} from '../dist/schemas/theme.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'

let db
before(async () => {
	db = drizzle(createMemoryD1())
	// Twice, so the wipe is run with the lists full.
	await seed(db)
	await seed(db)
})

const byName = (a, b) => a.name.localeCompare(b.name)
const sortedNames = (names) => [...names].sort((a, b) => a.localeCompare(b))

test("theme_elements: the design system's elements needing an sf- class, and the generic boxes not", async () => {
	const rows = (await db.select().from(themeElements)).sort(byName)
	assert.deepEqual(
		rows,
		[
			...ELEMENTS_WITH_A_THEME_LOOK.map((name) => ({ name, mustWearSf: true })),
			...GENERIC_BOXES.map((name) => ({ name, mustWearSf: false })),
		].sort(byName),
	)
})

test("css_properties: the design system's theme properties, with place and passing down", async () => {
	const rows = (await db.select().from(cssProperties)).sort(byName)
	assert.deepEqual(
		rows,
		THEME_PROPERTIES.map(({ name, place, passesDown }) => ({ name, place, passesDown })).sort(
			byName,
		),
	)
})

test('design_tokens: every token in full', async () => {
	const rows = await db.select().from(designTokens)
	assert.deepEqual(
		sortedNames(rows.map((r) => r.name)),
		sortedNames(TOKENS_IN_FULL.map((t) => t.name)),
	)
})

test("spec_parts: the spec's parts, as whole custom properties", async () => {
	const rows = await db.select().from(specParts)
	assert.deepEqual(sortedNames(rows.map((r) => r.name)), sortedNames(SPEC_PARTS))
	assert.ok(rows.some((r) => r.name === '--sf-divider'))
})

test("class_pseudo_classes: each vocabulary class's pseudo-class, as the old column still has it", async () => {
	const expected = VOCABULARY.filter((v) => v.pseudo)
		.map((v) => ({ className: v.name, pseudo: v.pseudo }))
		.sort((a, b) => a.className.localeCompare(b.className))
	const rows = (await db.select().from(classPseudoClasses)).sort((a, b) =>
		a.className.localeCompare(b.className),
	)
	assert.ok(expected.length > 0)
	assert.deepEqual(rows, expected)
	// The old column, which the stylesheet generator reads until it goes.
	const old = (await db.select().from(classVocabulary))
		.filter((v) => v.pseudo !== null)
		.map((v) => ({ className: v.name, pseudo: v.pseudo }))
		.sort((a, b) => a.className.localeCompare(b.className))
	assert.deepEqual(old, expected)
})
