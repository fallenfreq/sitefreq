import type { DefaultTreeAdapterTypes, Token } from 'parse5'

// Where each part of a page's code is in it, for the code view: its cursor (codeViewCursor.ts) and
// what the page can't keep (codeViewProblems.ts). The page's own reading doesn't keep it, so it's
// parse5's, which reads HTML as the browser does: Prettier's reader refuses code the page reads, and
// a count of `<` would take one typed in text for a tag. It loads as the code view opens (43 KB
// gzipped), so it's there by the time it closes.

// Without parse5 (it couldn't load; the next opening tries again) nothing is found: a selected block
// goes as the text nearest it, a place in a tag is lost, as the marker breaks the tag, and nothing is
// marked.
let parse5: typeof import('parse5') | null = null
let loading: Promise<unknown> | undefined
export const loadParse5 = () =>
	(loading ??= import('parse5').then(
		(loaded) => (parse5 = loaded),
		() => (loading = undefined),
	))

// The page reads code in a body (TipTap's elementFromString), and so does parse5 here.
export const BODY = '<body>'

// A tag's place in the code, and which: one opening a block, closing one, or a block's whole tag
// (a picture's).
export interface Tag {
	from: number
	to: number
	kind: 'opens' | 'closes' | 'whole'
}

/** The code's elements and comments, in its order, its tags, and where it has text other than spaces
 * between tags. */
interface Places {
	elements: DefaultTreeAdapterTypes.Element[]
	comments: DefaultTreeAdapterTypes.CommentNode[]
	tags: Tag[]
	texts: { from: number; to: number }[]
}

export const placesIn = (code: string): Places => {
	const elements: DefaultTreeAdapterTypes.Element[] = []
	const comments: DefaultTreeAdapterTypes.CommentNode[] = []
	const tags: Tag[] = []
	const texts: { from: number; to: number }[] = []
	if (!parse5) return { elements, comments, tags, texts }
	const { defaultTreeAdapter: tree } = parse5
	const place = ({ startOffset, endOffset }: Token.Location) => ({
		from: startOffset - BODY.length,
		to: endOffset - BODY.length,
	})
	const walk = (parent: DefaultTreeAdapterTypes.ParentNode) => {
		for (const child of tree.getChildNodes(parent)) {
			if (tree.isTextNode(child) && child.sourceCodeLocation && /\S/.test(child.value))
				texts.push(place(child.sourceCodeLocation))
			if (tree.isCommentNode(child)) comments.push(child)
			if (!tree.isElementNode(child)) continue
			elements.push(child)
			const at = child.sourceCodeLocation
			if (at?.startTag && at.endTag)
				tags.push(
					{ ...place(at.startTag), kind: 'opens' },
					{ ...place(at.endTag), kind: 'closes' },
				)
			else if (at?.startTag)
				tags.push({
					...place(at.startTag),
					kind: child.childNodes.length ? 'opens' : 'whole',
				})
			walk(child)
		}
	}
	walk(
		parse5.parse(`${BODY}${code}</body>`, {
			sourceCodeLocationInfo: true,
			// As the browser reads HTML that isn't a page's own.
			scriptingEnabled: false,
		}),
	)
	return { elements, comments, tags, texts }
}
