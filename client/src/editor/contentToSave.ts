import type { JSONContent } from '@tiptap/core'

const isEmptyLine = ({ type, content, attrs = {} }: JSONContent) =>
	type === 'paragraph' && !content?.length && Object.values(attrs).every((value) => !value)

/**
 * A page's content as it's saved. The editor keeps an empty paragraph after a last block that isn't a
 * paragraph, for the next block to be typed in (TipTap's trailing node): it's the editor's, not the
 * page's, so it isn't saved, and the editor puts it back when the page is opened. One after another
 * paragraph is the author's.
 */
export function contentToSave({ content = [], ...doc }: JSONContent): JSONContent {
	const last = content.at(-1)
	const before = content.at(-2)
	if (!last) return { type: 'doc', content: [{ type: 'paragraph' }] }
	const isTheEditors = before !== undefined && before.type !== 'paragraph' && isEmptyLine(last)
	return { ...doc, content: isTheEditors ? content.slice(0, -1) : content }
}
