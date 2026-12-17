import { SPEC_PARTS, THEME_PROPERTIES } from '@sitefreq/design-system/themeProperties'
import { TOKENS_IN_FULL } from '@sitefreq/design-system/tokens'
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import { type Db, insertsOf, writeTogether } from '../db.js'
import {
	classPseudoClasses,
	cssProperties,
	designTokens,
	specParts,
	themeElements,
} from '../schemas/theme.js'
import { HTML_ELEMENTS } from './classRules.js'

// The lists a theme's rows name (T-185's "The tables"), each made from its source in code. The
// class vocabulary itself is written by the seed, before these.

// The elements a rule may name alone, with no sf- class (T-185).
const ELEMENTS_WITHOUT_SF = new Set(['div', 'span'])

// Writes the five lists, as one batch. The vocabulary must be written first.
export async function seedDesignLists(db: Db): Promise<void> {
	await writeTogether(db, [
		...insertsOf(
			db,
			themeElements,
			[...HTML_ELEMENTS].map((name) => ({
				name,
				mustWearSf: !ELEMENTS_WITHOUT_SF.has(name),
			})),
		),
		...insertsOf(
			db,
			cssProperties,
			THEME_PROPERTIES.map(({ name, place, passesDown }) => ({ name, place, passesDown })),
		),
		...insertsOf(
			db,
			designTokens,
			TOKENS_IN_FULL.map(({ name }) => ({ name })),
		),
		...insertsOf(
			db,
			specParts,
			SPEC_PARTS.map((name) => ({ name })),
		),
		...insertsOf(
			db,
			classPseudoClasses,
			VOCABULARY.flatMap(({ name, pseudo }) => (pseudo ? [{ className: name, pseudo }] : [])),
		),
	])
}

// Clears the five lists. Run after the themes are deleted, as their rows point at the lists.
export async function wipeDesignLists(db: Db): Promise<void> {
	await db.batch([
		db.delete(classPseudoClasses),
		db.delete(themeElements),
		db.delete(cssProperties),
		db.delete(designTokens),
		db.delete(specParts),
	])
}
