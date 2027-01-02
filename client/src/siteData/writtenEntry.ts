// An entry of the site's saved data as it's written on the Data page: read and checked by the rules the
// server saves it by, with each thing wrong placed in its text.
import type { CodeProblem } from '#/editor/extensions/codeProblems'
import { isTextType, typeRefusals, valueRefusals } from '@sitefreq/api/addedDataEntries'
import {
	siteDataEntryId,
	takenBy,
	type EditedAs,
	type EntryRefusal,
} from '@sitefreq/api/siteDataEntries'
import { asWritten, textPaths } from '@sitefreq/shared/dataInText'
import { placeInJson, readJson } from './readJson'

/** What of an entry is written there. */
export interface WrittenEntry {
	id: string
	/** Its type's text; none for one of the platform's, whose type is in code. */
	type: string | null
	editedAs: EditedAs
	text: string
}

type Read<Value> = { value: Value } | { problems: CodeProblem[] }

const placed = (text: string, refusals: readonly EntryRefusal[]): CodeProblem[] =>
	refusals.map(({ path, isName, message }) => ({ ...placeInJson(text, path, isName), message }))

/** The type written for an entry an admin added, or what's wrong with it. */
export function readType(text: string): Read<unknown> {
	const written = readJson(text)
	if ('problem' in written) return { problems: [written.problem] }
	const refusals = typeRefusals(written.value)
	return refusals.length ? { problems: placed(text, refusals) } : written
}

/** What's written in an entry, by the rules the server saves it by, or what's wrong with it. One whose
 * type is wrong is read as JSON alone: the type says so. */
export function readEntry({ id, type, editedAs, text }: WrittenEntry): Read<unknown> {
	const written =
		editedAs === 'json'
			? readJson(text)
			: editedAs === 'picture'
				? { value: text || null }
				: { value: text }
	if ('problem' in written) return { problems: [written.problem] }
	const { value } = written
	const platforms = siteDataEntryId.safeParse(id)
	if (platforms.success) {
		const taken = takenBy(platforms.data, value)
		return 'value' in taken ? taken : { problems: placed(text, taken.refusals) }
	}
	const readAs = readType(type ?? '')
	const refusals = 'value' in readAs ? valueRefusals(readAs.value, value) : []
	return refusals.length ? { problems: placed(text, refusals) } : { value }
}

/** What's wrong with it, if it couldn't be read. */
export const problemsOf = (written: Read<unknown>) =>
	'problems' in written ? written.problems : []
/** What's wrong with what's written in an entry, and where. */
export const problemsIn = (entry: WrittenEntry): CodeProblem[] => problemsOf(readEntry(entry))
/** What's wrong with a type, and where. */
export const problemsInType = (type: string): CodeProblem[] => problemsOf(readType(type))

/** How a page writes each text and number of an entry, given its type and its text as they were saved; and
 * all of one that's a list or a group, for a component's setting. */
export function writtenInPages(id: string, type: string, text: string) {
	const value: unknown = isTextType(JSON.parse(type)) ? text : JSON.parse(text)
	return {
		inText: textPaths({ [id]: value }).map(asWritten),
		inSettings: typeof value === 'object' && value !== null ? asWritten(id) : null,
	}
}
