// What's wrong with the saved data a page uses, as warnings beside the page rules' (pageWarnings.ts). Not a
// rule of the design system's: it's about the site's own data.
import type { OtherCheck } from '#/editor/extensions/pageWarnings'
import type { PageWarning } from '#/editor/pageRules'
import { onDataChange } from '#/siteData/siteData'
import {
	asWritten,
	dataInText,
	spacedDataInText,
	textAt,
	type DataValues,
} from '@sitefreq/shared/dataInText'
import type { Node as PMNode } from '@tiptap/pm/model'
import { isInCode, pathOf, SAVED_DATA } from './pieces'

const RULE = 'saved-data'

/** Each value the page names that the data hasn't got, and each written with spaces, which names none. */
export function dataWarnings(doc: PMNode, values: DataValues): PageWarning[] {
	const warnings: PageWarning[] = []
	const problem = (block: number, message: string) =>
		warnings.push({ rule: RULE, type: 'problem', message, blocks: [block] })
	const isMissing = (path: string) => textAt(values, path) === undefined

	doc.descendants((node, pos, parent) => {
		if (node.type.name === SAVED_DATA) {
			const path = pathOf(node)
			if (isMissing(path))
				problem(
					pos,
					`The site's data has no text or number at ${path}, so nothing shows here.`,
				)
		}
		if (!node.isInline) return true
		// The line it's in: a run of text isn't a block.
		const line = pos - doc.resolve(pos).parentOffset - 1
		const link = node.marks.find(({ type }) => type.name === 'link')
		const address = String(link?.attrs['href'] ?? '')
		for (const { path } of dataInText(address))
			if (isMissing(path))
				problem(
					line,
					`The site's data has no text or number at ${path}, which a link's address here has, so it isn't a link.`,
				)
		for (const text of [address, isInCode(node, parent) ? '' : (node.text ?? '')])
			for (const { path } of spacedDataInText(text))
				problem(line, `Saved data is written with no spaces inside: ${asWritten(path)}.`)
		return true
	})
	return warnings
}

/** That check for the page's warnings, made again as the data changes. */
export const dataCheck = (values: DataValues): OtherCheck => ({
	check: (doc) => dataWarnings(doc, values),
	onChange: (again) => onDataChange(values, again),
})
