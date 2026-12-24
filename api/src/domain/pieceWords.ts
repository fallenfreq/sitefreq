// A theme's pieces in the author's words, as a finding names them, whether the piece was found as a
// file was made into rows (themeRows.ts) or as its stylesheet was built (stylesheetBuilder.ts).
import type { SettingTarget } from './themePieces.js'

export const tokenWords = (name: string) => `the token ${name}`
export const partWords = (name: string) => `the part ${name}`
export const defaultOrFormulaWords = (name: string, workedOut: boolean) =>
	`${partWords(name)}'s ${workedOut ? 'formula' : 'default'}`
export const themeWideWords = (parentPart: string) =>
	`its value for its parent's part ${parentPart}`
export const madePropertyWords = (property: string) => `its formula for ${property}`

/** What a rule's setting sets. */
export const settingWords = (target: SettingTarget) =>
	target.kind === 'property'
		? target.name
		: target.kind === 'specPart'
			? `spec part ${target.name}`
			: `${target.whose === 'own' ? '' : "parent's "}part ${target.name}`
/** A rule's setting, and a made property it joins, after the rule's label (ruleLabel). */
export const ruleSettingWords = (label: string, target: SettingTarget) =>
	`${label}: its ${settingWords(target)}`
export const ruleMakesWords = (label: string, property: string) => `${label}: making ${property}`

/** Why a second rule of a theme for the same elements can't be kept. */
export const SAME_ELEMENTS = 'An earlier rule of the theme styles the same elements'
