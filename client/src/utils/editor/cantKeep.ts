import { Icon } from '#/editor/extensions/iconExtension'
import { TextStyleMark } from '#/editor/extensions/textStyleMark'
import { isLookProperty, readLook } from '#/editor/textLooks'
import {
	DOMParser,
	DOMSerializer,
	Schema,
	Slice,
	type DOMOutputSpec,
	type MarkSpec,
	type NodeSpec,
	type ParseOptions,
	type TagParseRule,
} from '@tiptap/pm/model'

// In the check's copy of the page's schema, each block and mark has one more setting: the element
// it was read from, which its outermost element carries when it's written.
const FROM = 'cantKeepFrom'
const FROM_ATTRIBUTE = 'data-cant-keep-from'

const short = (text: string, most = 30) =>
	text.length > most ? `${text.slice(0, most - 1)}…` : text
const quoted = (value: string) => `"${short(value).replaceAll('"', '&quot;')}"`
const label = (el: Element) => `<${el.localName}${el.id ? ` id=${quoted(el.id)}` : ''}>`
// What its rule tells an element by (`data-type="taskList"`), not one of its settings.
export const kindOf = (rule: TagParseRule) =>
	new Set([...rule.tag.matchAll(/\[([\w-]+)/g)].flatMap(([, name]) => name ?? []))
// A style property's name as the browser takes it: in any case, but a custom one's (`--x`) as is.
const property = (name: string) => (name.startsWith('--') ? name : name.toLowerCase())
// The properties a style sets, as written (`text-decoration`, not its parts) and without its
// comments: each one the browser takes.
const styleProperties = (style: string) => {
	const tmp = document.createElement('div')
	tmp.style.cssText = style
	const named = style
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.split(';')
		.map((declaration) => property(declaration.split(':')[0]!.trim()))
	return [...new Set(named)].filter((name) => name && tmp.style.getPropertyValue(name))
}

/**
 * Something the page can't keep, said for its author, and where it goes instead in code (for the
 * code view: "Put it on a span around it"). It's about an element or a comment, and when it's one
 * of the element's attributes, which: its class or style for a class name or style property.
 */
export interface Lost {
	what: string
	advice: string
	about: Element | Comment
	attribute?: string
}
/**
 * The settings ProseMirror hands the reader of a paste. One is internal to ProseMirror, so not in
 * its types (`ruleFromNode`, prosemirror-model's from_dom.ts): a rule tried on each element before
 * the page's, which passes over the line break ending a copy from a web page.
 */
export type PieceReading = ParseOptions & {
	ruleFromNode?: (node: Node) => Omit<TagParseRule, 'tag'> | null
}

/** A setting's value the page can't take, which stops the reading: whose it is, and why. */
export class CantRead extends Error {
	readonly about: Element
	constructor(about: Element, cause: unknown) {
		super(cause instanceof Error ? cause.message : String(cause), { cause })
		this.about = about
	}
}

const lostOf = (about: Element | Comment, what: string, advice = '', attribute?: string): Lost =>
	attribute === undefined ? { what, advice, about } : { what, advice, about, attribute }

// The reading with each part's element taken off.
const withoutFrom = (json: unknown): unknown =>
	Array.isArray(json)
		? json.map(withoutFrom)
		: json && typeof json === 'object'
			? Object.fromEntries(
					Object.entries(json)
						.filter(([key]) => key !== FROM)
						.map(([key, value]) => [key, withoutFrom(value)]),
				)
			: json

const withFrom = (out: DOMOutputSpec, from: unknown): DOMOutputSpec => {
	if (typeof from !== 'number' || typeof out === 'string') return out
	if (Array.isArray(out)) {
		const [tag, second, ...rest] = out
		const attrs =
			typeof second === 'object'
			&& second !== null
			&& !Array.isArray(second)
			&& !(second instanceof Node)
				? second
				: null
		return attrs
			? [tag, { ...attrs, [FROM_ATTRIBUTE]: from }, ...rest]
			: [tag, { [FROM_ATTRIBUTE]: from }, ...out.slice(1)]
	}
	const dom = 'dom' in out ? out.dom : out
	if (dom instanceof Element) dom.setAttribute(FROM_ATTRIBUTE, String(from))
	return out
}

// Tells `seen` each attribute the page reads of these elements, the code's own, which nothing else
// holds. Styles aren't watched: a style the page keeps it writes back, and one it only looks at
// (bold's `font-weight` on `<b>`, to rule out `normal`) it doesn't keep.
const watch = (elements: Element[], seen: (el: Element, name: string) => void) => {
	for (const el of elements) {
		const getAttribute = el.getAttribute.bind(el)
		const hasAttribute = el.hasAttribute.bind(el)
		el.getAttribute = (name) => {
			seen(el, name.toLowerCase())
			return getAttribute(name)
		}
		el.hasAttribute = (name) => {
			seen(el, name.toLowerCase())
			return hasAttribute(name)
		}
	}
}

/**
 * What of the elements in `body` the page can't keep, in their order, and how it read them. It
 * changes the elements (their attribute reading): give it a copy. Without `asPiece` they're read
 * as a whole page, as the code view reads its code, which TipTap has read first, refusing an
 * element the page doesn't know (`errorOnInvalidContent`) and a value a setting can't take. With
 * it, as a piece, with the settings ProseMirror hands its reader for a paste: where the paste lands
 * (the same place in a copy of the page), and an element its own rule passes over (the line break
 * ending a copy from a web page) isn't lost.
 *
 * The elements are read with the page's rules, watching which attributes they read, and written
 * back as the page writes them; each element is compared with what was written for it. An
 * attribute, class name or style property is kept if it was written for it; an attribute also if
 * it was read, to be written the page's own way (a cell's `align`, as `text-align`), by another
 * element (a column's width, by its cells) or left out as the default it is (`colspan="1"`).
 * Anything else is lost, as is an element nothing was written for (bold in a code block), and a
 * comment. What the page adds or rewrites itself (spaces, attribute order, `color: red;`) doesn't
 * count. A mark is lost too on words that don't come out inside what was written for it, a mark
 * inside having replaced it (inline code in bold, nested text styles); and a look the page can't
 * keep where it is says where it goes.
 */
export const cantKeep = (
	schema: Schema,
	body: Element,
	asPiece?: PieceReading,
): { lost: Lost[]; read: Slice } => {
	const elements = [...body.querySelectorAll('*')]
	const index = new Map(elements.map((el, i) => [el, i]))
	// The rule that took each element, and for which block or mark.
	const taken = new Map<Element, TagParseRule>()
	const takenAs = new Map<Element, { mark: boolean; name: string }>()

	// Which attributes the page read of each element: of the one its rule took (`own`), or of
	// another (a cell, of its table's column list); not when a rule tries an element and passes it
	// by.
	const reads = { own: new Map<Element, Set<string>>(), other: new Map<Element, Set<string>>() }
	const noted = (map: Map<Element, Set<string>>, el: Element, read: string) => {
		const set = map.get(el)
		if (set) set.add(read)
		else map.set(el, new Set([read]))
	}
	let reading: [Element, string][] | null = null
	watch(elements, (el, read) => reading?.push([el, read]))

	// Each value is tried as it's read, where its element is known: ProseMirror tries them only once
	// the whole page is.
	const tryValues = (settings: NodeSpec['attrs'], values: object | null | undefined) => {
		for (const [name, value] of Object.entries(values ?? {})) {
			const validate = settings?.[name]?.validate
			if (typeof validate === 'function') validate(value)
		}
	}
	const traced = (
		rule: TagParseRule,
		as: { mark: boolean; name: string },
		settings: NodeSpec['attrs'],
	): TagParseRule => ({
		...rule,
		getAttrs: (dom) => {
			const seen: [Element, string][] = []
			reading = seen
			let attrs
			try {
				attrs = rule.getAttrs ? rule.getAttrs(dom) : (rule.attrs ?? null)
				if (attrs) tryValues(settings, attrs)
			} catch (cause) {
				throw new CantRead(dom, cause)
			} finally {
				reading = null
			}
			if (attrs === false) return false
			taken.set(dom, rule)
			takenAs.set(dom, as)
			for (const [el, read] of seen) noted(el === dom ? reads.own : reads.other, el, read)
			return { ...attrs, [FROM]: index.get(dom) ?? null }
		},
	})
	const nodes: Record<string, NodeSpec> = {}
	schema.spec.nodes.forEach((name, spec) => {
		const { parseDOM, toDOM } = spec
		// Text has no settings.
		nodes[name] =
			name === 'text'
				? spec
				: {
						...spec,
						attrs: { ...spec.attrs, [FROM]: { default: null } },
						...(parseDOM && {
							parseDOM: parseDOM.map((rule) =>
								traced(rule, { mark: false, name }, spec.attrs),
							),
						}),
						...(toDOM && { toDOM: (node) => withFrom(toDOM(node), node.attrs[FROM]) }),
					}
	})
	const marks: Record<string, MarkSpec> = {}
	schema.spec.marks.forEach((name, spec) => {
		const { parseDOM, toDOM } = spec
		marks[name] = {
			...spec,
			attrs: { ...spec.attrs, [FROM]: { default: null } },
			// A rule for a style (bold's `font-weight`) reads no element of its own.
			...(parseDOM && {
				parseDOM: parseDOM.map((rule) =>
					rule.tag === undefined ? rule : traced(rule, { mark: true, name }, spec.attrs),
				),
			}),
			...(toDOM && {
				toDOM: (mark, inline) => withFrom(toDOM(mark, inline), mark.attrs[FROM]),
			}),
		}
	})
	const check = new Schema({ topNode: schema.topNodeType.name, nodes, marks })
	const parser = DOMParser.fromSchema(check)
	// What the piece's own rule passed over.
	const passedOver = new Set<Element>()
	const piece = (settings: PieceReading): PieceReading => {
		const { context, ruleFromNode } = settings
		return {
			...settings,
			...(context && {
				context: check.nodeFromJSON(context.doc.toJSON()).resolve(context.pos),
			}),
			ruleFromNode: (dom) => {
				const rule = ruleFromNode?.(dom) ?? null
				if (rule?.ignore && dom instanceof Element) passedOver.add(dom)
				return rule
			},
		}
	}
	const read = asPiece
		? parser.parseSlice(body, piece(asPiece))
		: new Slice(parser.parse(body).content, 0, 0)
	const writtenFor = new Map<number, Element[]>()
	for (const el of DOMSerializer.fromSchema(check)
		.serializeFragment(read.content)
		.querySelectorAll(`[${FROM_ATTRIBUTE}]`)) {
		const from = Number(el.getAttribute(FROM_ATTRIBUTE))
		writtenFor.set(from, [...(writtenFor.get(from) ?? []), el])
	}
	const written = (el: Element) => writtenFor.get(index.get(el)!) ?? []
	const looks = check.marks[TextStyleMark.name]
	if (!looks) throw new Error("The page's schema has no text style mark")
	// The mark whose rule took an element, and the one it was written as: a code block's `<code>`,
	// taken by inline code's rule, is written as the block.
	const markOf = (el: Element) => {
		const as = takenAs.get(el)
		return as?.mark ? check.marks[as.name] : undefined
	}
	const writtenMark = (el: Element) => (written(el).length ? markOf(el) : undefined)
	// The words a part holds, compared spaces aside, as the page tidies them.
	const words = (el: Element) => (el.textContent ?? '').replace(/\s+/g, '')
	// The element of a mark inside this mark's element that took words from it: written outside
	// what was written for it, its mark excluding this one (inline code in bold, nested text
	// styles), as ProseMirror reads it. Only when words didn't all come out inside.
	const takenFrom = (el: Element): Element | undefined => {
		const mark = markOf(el)
		const as = written(el)
		if (!mark || as.map(words).join('') === words(el)) return undefined
		const inner = [...el.querySelectorAll('*')].filter(
			(part) => markOf(part) && written(part).some((w) => !as.some((o) => o.contains(w))),
		)
		return inner.find((part) => markOf(part)?.excludes(mark))
	}
	// What to write instead: looks on one span, and inline code, the one mark that excludes
	// others, on its own.
	const insideAdvice = (outer: Element, inner: Element) => {
		const [outerMark, innerMark] = [markOf(outer), markOf(inner)]
		if (outerMark === looks && innerMark === looks) return '. Put the looks on one span'
		if (!outerMark || !innerMark || innerMark === outerMark || !innerMark.excludes(outerMark))
			return ''
		return outerMark === looks
			? ': inline code takes no looks'
			: ': inline code takes no other formatting'
	}
	// Where a look goes, on other formatting, which can't keep it.
	const lookAdvice = (el: Element, isLook: boolean) => {
		const mark = writtenMark(el)
		if (!isLook || !mark || mark === looks) return ''
		return mark.excludes(looks)
			? ': inline code takes no looks'
			: '. Put it on a span around it'
	}
	// What the page writes at an element's place: what was written for it, or else what it writes
	// there as part of the block around it (a code block's code, a table's body), the same one of
	// that tag where it writes several.
	const writtenAt = (el: Element): Element[] => {
		const own = written(el)
		const around = el.parentElement
		if (own.length || !around || around === body) return own
		const alike = (parent: Element) =>
			[...parent.children].filter((child) => child.localName === el.localName)
		const nth = alike(around)
			.filter((part) => !written(part).length)
			.indexOf(el)
		return writtenAt(around).flatMap((w) =>
			alike(w)
				.filter((part) => !part.hasAttribute(FROM_ATTRIBUTE))
				.slice(nth, nth + 1),
		)
	}
	// An element the page can't keep, whose words it reads (`<font>`), is named by its opening tag;
	// one whose words go too (`<title>`), or that has none, whole. ProseMirror is asked, reading it
	// alone.
	const keepsWords = (el: Element) => {
		const box = document.createElement('div')
		box.appendChild(el.cloneNode(true))
		const { content } = DOMParser.fromSchema(schema).parseSlice(box)
		return !!content.textBetween(0, content.size, ' ', ' ').trim()
	}
	const named = (el: Element) => {
		const bare = el.cloneNode(false)
		return bare instanceof Element && keepsWords(el)
			? bare.outerHTML.replace(/<\/[^>]*>$/, '')
			: el.outerHTML
	}
	const isIcon = (el: Element) => takenAs.get(el)?.name === Icon.name
	const lost = (el: Element): Lost[] => {
		if (passedOver.has(el)) return []
		const rule = taken.get(el)
		const kind = rule ? kindOf(rule) : new Set<string>()
		const attributes = [...el.attributes].filter(({ name }) => !kind.has(name))
		const writtenAs = writtenAt(el)
		const inner = takenFrom(el)
		const inside = inner
			? [
					lostOf(
						inner,
						`${short(inner.outerHTML, 40)} inside ${label(el)}`,
						insideAdvice(el, inner),
					),
				]
			: []
		// Its own block or mark, written: what its rule read of it, its settings keep.
		const ownRule = rule && written(el).length ? rule : null
		const wasRead = (what: string) =>
			!!(reads.other.get(el)?.has(what) || (ownRule && reads.own.get(el)?.has(what)))
		// Nothing written for it, nor read by another element (a column, by its cells, even one with
		// no width: it holds its place), nor taken apart for what it holds (a table's head, a video's
		// box), nor left out for what others read in it (a column list).
		const readElsewhere =
			reads.other.has(el)
			|| (!!rule?.ignore
				&& [...el.querySelectorAll('*')].some((part) => reads.other.has(part)))
		if (!rule?.skip && !writtenAs.length && !readElsewhere) {
			if (inside.length) return inside
			// Spaces the page takes out at a line's start or end (a bold space) leave nothing to write.
			if (!el.children.length && el.textContent && !el.textContent.trim()) return []
			const around = el.parentElement
			return [
				lostOf(
					el,
					short(named(el), 40)
						+ (around && around !== body ? ` inside ${label(around)}` : ''),
					// A link or formatting on an icon.
					around && isIcon(around) ? '. Put it around the icon' : '',
				),
			]
		}
		return [
			...inside,
			...attributes.flatMap(({ name, value }): Lost[] => {
				if (name === 'class')
					return [...el.classList]
						.filter((cls) => !writtenAs.some((w) => w.classList.contains(cls)))
						.map((cls) =>
							lostOf(
								el,
								`the class ${cls} on ${label(el)}`,
								// `sf` is drawn on every element of a page that takes the theme's
								// look (docs/design-system/essentials/page-format.md, "Blocks"), never
								// written.
								cls === 'sf'
									? ": a page's HTML never needs sf, as every element that takes the theme's look wears it already"
									: lookAdvice(el, !!readLook(cls)),
								name,
							),
						)
				if (name === 'style')
					return styleProperties(value)
						.filter(
							(p) =>
								!writtenAs.some(
									(w) => w instanceof HTMLElement && w.style.getPropertyValue(p),
								),
						)
						.map((p) =>
							lostOf(
								el,
								`${p} in the style of ${label(el)}`,
								lookAdvice(el, isLookProperty(p)),
								name,
							),
						)
				if (writtenAs.some((w) => w.hasAttribute(name)) || wasRead(name)) return []
				return [
					lostOf(
						el,
						`${value ? `${name}=${quoted(value)}` : name} on ${name === 'id' ? `<${el.localName}>` : label(el)}`,
						// Drawn on every icon with no name, never written
						// (docs/design-system/essentials/page-format.md, "Icons").
						name === 'aria-hidden' && isIcon(el)
							? ': an icon with no aria-label is hidden from screen readers already'
							: '',
						name,
					),
				]
			}),
		]
	}

	const problems: Lost[] = []
	const walker = document.createTreeWalker(
		body,
		NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT,
	)
	for (let at = walker.nextNode(); at; at = walker.nextNode()) {
		if (at instanceof Comment) problems.push(lostOf(at, `comments: <!--${short(at.data)}-->`))
		else if (at instanceof Element) problems.push(...lost(at))
	}
	// The reading in the page's schema: text the check kept apart by its element joins again (two
	// `<b>`s side by side).
	return { lost: problems, read: Slice.fromJSON(schema, withoutFrom(read.toJSON())) }
}
