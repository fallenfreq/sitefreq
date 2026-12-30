import type { SettingFault } from '#/componentSettings/giveSettings'
import { BODY, placesIn } from '#/editor/codePlaces'
import type { CodeProblem } from '#/editor/extensions/codeProblems'
import { logProblem } from '#/services/errors'
import { cantKeep, CantRead, type Lost } from '#/utils/editor/cantKeep'
import { elementFromString } from '@tiptap/core'
import type { Schema } from '@tiptap/pm/model'
import type { Token } from 'parse5'

/** What the page can't keep, in words, as leaving the code view says it. */
export const cantKeepWords = ({ what, advice }: Lost) => `The page can't keep ${what}${advice}.`

/** Why the page can't read its code, in words. */
export const cantReadWords = (why: string) =>
	`The page can't read this code: ${why.replace(/[^.!?]$/, '$&.')}`

const OF_THE_DOCUMENT = new Set(['html', 'head', 'body'])

/**
 * What of a page's code the page can't keep, and where it is; and what's wrong with a component's settings,
 * as `faultsOf` says of its element, which the page keeps as they're written.
 */
export function codeViewProblems(
	schema: Schema,
	code: string,
	faultsOf: (element: Element) => readonly SettingFault[] = () => [],
): CodeProblem[] {
	const page = elementFromString(code)
	// Read before the check, which changes how the elements are read. Both readers keep the code's
	// order, as both read HTML as browsers do.
	const elements = [...page.querySelectorAll('*')]
	const walker = document.createTreeWalker(page, NodeFilter.SHOW_COMMENT)
	const comments: Node[] = []
	while (walker.nextNode()) comments.push(walker.currentNode)
	const places = placesIn(code)
	// Without the document's own, which the code is read in.
	const written = places.elements.filter(({ nodeName }) => !OF_THE_DOCUMENT.has(nodeName))
	if (written.length !== elements.length) return []

	const placeOf = (about: Element | Comment, attribute?: string) => {
		if (about instanceof Comment)
			return places.comments[comments.indexOf(about)]?.sourceCodeLocation
		const at = written[elements.indexOf(about)]?.sourceCodeLocation
		return (attribute !== undefined && at?.attrs?.[attribute]) || at?.startTag || at
	}
	const problemAt = (at: Token.Location | null | undefined, message: string): CodeProblem[] =>
		at ? [{ from: at.startOffset - BODY.length, to: at.endOffset - BODY.length, message }] : []

	try {
		const lost = cantKeep(schema, page).lost.flatMap((part) =>
			problemAt(placeOf(part.about, part.attribute), cantKeepWords(part)),
		)
		const wrong = elements.flatMap((element) =>
			faultsOf(element).flatMap(({ setting, message }) =>
				problemAt(placeOf(element, setting.toLowerCase()), message),
			),
		)
		return [...lost, ...wrong]
	} catch (error) {
		// It stops the reading, so it's all there is to say until it's put right.
		if (error instanceof CantRead)
			return problemAt(placeOf(error.about), cantReadWords(error.message))
		logProblem(error, "The code view's check failed, so marks nothing")
		return []
	}
}
