import type { Node as PMNode } from '@tiptap/pm/model'

/**
 * Whether a textblock ends with a line break ProseMirror adds of its own (`addTextblockHacks`), so
 * its last line keeps its height: when it's empty, or ends in a line break (the schema's
 * `linebreakReplacement`) or in a newline (code). ProseMirror adds one after any other inline that
 * isn't text too (an icon), only to hold the cursor, which a page that's only read has no use for.
 */
export function endsWithBreak(textblock: PMNode): boolean {
	const last = textblock.lastChild
	if (!last) return true
	if (last.isText) return last.text?.endsWith('\n') ?? false
	return Boolean(last.type.spec.linebreakReplacement)
}

/**
 * Adds the break to each textblock's content box that needs one, once its content is drawn
 * (`appendChild`, as serializer.ts says why).
 */
export function addTrailingBreaks(document: Document, contentBoxes: Iterable<Element>): void {
	for (const box of contentBoxes) box.appendChild(document.createElement('br'))
}
