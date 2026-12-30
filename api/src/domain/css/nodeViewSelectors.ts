// Rules are written for the content tree: each block is one element and its child blocks are its
// children. A block a component renders (a node view) is one box too, in the editor and on
// published pages alike: the component's own box wears the block's classes and is the box its
// parent places. Inside it, a content box ([data-node-view-content]) holds the child blocks.
// throughNodeViews rewrites a selector so it reaches the same blocks through that content box:
//   - A child combinator also finds the blocks in a content box.
//   - A layout's content box is `display: contents`, so its first block comes right after the
//     component's own last part. Given stepAside (those layouts), a + or ~ after a child
//     combinator reaches it.
//   - Given shown (what counts as a shown block), a sibling combinator from any block to a later
//     one (`* + X`, `* ~ X`) starts from a shown block instead (`:where(shown) ~ X`), so a block
//     hidden at this width isn't counted. Given inFlow too, X must match it (a placed box isn't a
//     block after another); not shown, as where nothing queries a width a hide/show X never counts
//     as shown, and a hidden X draws nothing anyway. Only "any block" can be read so: CSS can't say
//     "the nearest shown block before X is a heading", so `h2 + p` still counts hidden blocks. Not
//     inside :has(), whose blocks may query another width.
//   - Given only (a compound selector), the element the selector finds must match it too: it's
//     added to the last compound selector, before any pseudo-element.
//   - Given from (a compound selector), so must the element the selector starts from: a test a browser
//     then makes only of the few elements that wear the rule's class, not of every element.
// Inserted tests have no specificity (:where) and a selector's alternatives share one, so a
// rewritten selector keeps the specificity it was written with.
// Selectors it can't map faithfully throw SelectorUnfit: :has() inside :has() (the browser drops
// the whole rule), a child or sibling combinator inside :not() / :is() / :where(), a :has()
// starting with a sibling combinator, a selector already written for node views, and one it can't
// read. Anything else thrown is a bug in it.
// Imports nothing, so node --test runs it as it is (api/test/).

/** A selector the rewrite can't map faithfully: why, and the selector. */
export class SelectorUnfit extends Error {
	override readonly name = 'SelectorUnfit'
}

const CBOX = ':where([data-node-view-content])'

const SELECTOR_ARGUMENT = /^:(not|is|where)$/i
// CSS 2's pseudo-elements, still allowed with one colon.
const ONE_COLON_PSEUDO_ELEMENT = /^:(before|after|first-line|first-letter)$/i
const IDENT_CHAR = /[\w\-\u00a0-\uffff]/

type Combinator = '' | ' ' | '>' | '+' | '~'

interface Context {
	stepAside: string
	shown: string
	only: string
	inFlow: string
	from: string
	inHas: boolean
}

interface Compound {
	text: string // as written, a :has() argument rewritten ('' for * alone)
	pseudoElement: string
}

interface Step {
	combinator: Combinator
	compound: Compound
}

interface Block {
	compound: Compound
	found: string[] // the selectors that find it
	parentFound: string[] | null // the parent's, when this block was reached by a child combinator
}

// stepAside: the layouts whose content box is `display: contents`, as a selector list. shown:
// what counts as a shown block, as a compound selector. only: what the element found must also
// match, as a compound selector. inFlow: what counts as a block in the flow, as a compound
// selector. from: what the element it starts from must also match, as a compound selector.
export function throughNodeViews(
	selector: string,
	stepAside = '',
	shown = '',
	only = '',
	inFlow = '',
	from = '',
): string {
	const ctx: Context = { stepAside, shown, only, inFlow, from, inHas: false }
	try {
		return mapList(selector, ctx, false).join(', ')
	} catch (error) {
		if (!(error instanceof SelectorUnfit)) throw error
		throw new SelectorUnfit(`throughNodeViews: ${error.message} in "${selector}"`)
	}
}

function mapList(list: string, ctx: Context, relative: boolean): string[] {
	const out = splitList(list).flatMap((complex) => {
		const steps = startingFrom(afterShown(parseSteps(complex, ctx, relative), ctx), ctx)
		let last: Block | null = null
		for (const [i, step] of steps.entries()) {
			if (step.compound.pseudoElement && i < steps.length - 1)
				throw new SelectorUnfit('a pseudo-element before the last step')
			last = nextBlock(last, step, ctx, relative)
		}
		if (!last) throw new SelectorUnfit('an empty selector')
		const pseudoElement = last.compound.pseudoElement
		const only = ctx.inHas ? '' : ctx.only
		return last.found.map((s) => s + only + pseudoElement)
	})
	return [...new Set(out)]
}

// ─── Mapping ─────────────────────────────────────────────────────────────

function startingFrom(steps: Step[], ctx: Context): Step[] {
	if (!ctx.from || ctx.inHas) return steps
	return steps.map((step, i) =>
		i > 0
			? step
			: { ...step, compound: { ...step.compound, text: step.compound.text + ctx.from } },
	)
}

function afterShown(steps: Step[], ctx: Context): Step[] {
	if (!ctx.shown || ctx.inHas) return steps
	const anyThenLater = (i: number): boolean => {
		const step = steps[i]
		const next = steps[i + 1]
		return (
			!!step
			&& !step.compound.text
			&& !step.compound.pseudoElement
			&& (next?.combinator === '+' || next?.combinator === '~')
		)
	}
	const shown = `:where(${ctx.shown})`
	const inFlow = ctx.inFlow && `:where(${ctx.inFlow})`
	return steps.map((step, i) => ({
		combinator: anyThenLater(i - 1) ? '~' : step.combinator,
		compound: anyThenLater(i)
			? { ...step.compound, text: shown }
			: anyThenLater(i - 1)
				? { ...step.compound, text: step.compound.text + inFlow }
				: step.compound,
	}))
}

function nextBlock(prev: Block | null, step: Step, ctx: Context, relative: boolean): Block {
	const { combinator: comb, compound: c } = step
	if (!prev) {
		// The first block: anywhere, or inside :has() relative to the element :has() is on.
		if (comb === '+' || comb === '~')
			throw new SelectorUnfit('a sibling step straight inside :has()')
		return block(c, comb === '>' ? ['>', `> ${CBOX} >`] : [''], null)
	}
	const parents = prev.found
	if (comb === '>') {
		const links = relative
			? parents.flatMap((p) => [`${p} >`, `${p} > ${CBOX} >`])
			: [`:is(${[...parents, ...parents.map((p) => `${p} > ${CBOX}`)].join(', ')}) >`]
		return block(c, links, parents)
	}
	const next = block(c, linksFrom(parents, comb, relative), null)
	if (comb === ' ' || !prev.parentFound || !ctx.stepAside || relative) return next
	// The first block of a `display: contents` content box follows the component's own last part.
	const asideLink = `${fold(prev.parentFound)}:where(${ctx.stepAside}) > ${compound(prev.compound.text)} ${comb} ${CBOX} >`
	const first = comb === '+' ? ':where(:first-child)' : ''
	return { ...next, found: [...next.found, join(asideLink, compound(c.text, first))] }
}

function block(c: Compound, links: string[], parentFound: string[] | null): Block {
	return { compound: c, found: links.map((l) => join(l, compound(c.text))), parentFound }
}

function linksFrom(boxes: string[], comb: Combinator, relative: boolean): string[] {
	return relative ? boxes.map((b) => `${b} ${comb}`) : [`${fold(boxes)} ${comb}`]
}

function fold(alternatives: string[]): string {
	const [only, ...rest] = alternatives
	return only !== undefined && rest.length === 0 ? only : `:is(${alternatives.join(', ')})`
}

function join(link: string, compoundText: string): string {
	const l = link.trimEnd()
	return l ? `${l} ${compoundText}` : compoundText
}

function compound(...parts: string[]): string {
	return parts.join('') || '*'
}

// ─── Parsing ─────────────────────────────────────────────────────────────

function parseSteps(text: string, ctx: Context, relative: boolean): Step[] {
	const steps: Step[] = []
	let comb: Combinator = ''
	let spaced = false
	let i = 0
	while (i < text.length) {
		const ch = text.charAt(i)
		if (/\s/.test(ch)) {
			spaced = true
			i++
		} else if (ch === '>' || ch === '+' || ch === '~') {
			if (comb) throw new SelectorUnfit('two combinators in a row')
			comb = ch
			i++
		} else {
			let j = i
			while (j < text.length && !/[\s>+~]/.test(text.charAt(j))) j = skip(text, j)
			if (steps.length === 0 && comb && !relative)
				throw new SelectorUnfit('a leading combinator')
			if (!comb && (steps.length > 0 || relative) && (spaced || steps.length === 0))
				comb = ' '
			steps.push({ combinator: comb, compound: parseCompound(text.slice(i, j), ctx) })
			comb = ''
			spaced = false
			i = j
		}
	}
	if (comb) throw new SelectorUnfit('a trailing combinator')
	if (steps.length === 0) throw new SelectorUnfit('an empty selector')
	return steps
}

function parseCompound(text: string, ctx: Context): Compound {
	const c: Compound = { text: '', pseudoElement: '' }
	let i = 0
	if (text.charAt(0) === '*') i = 1
	else if (/[a-z]/i.test(text.charAt(0))) {
		i = readIdent(text, 0)
		c.text = text.slice(0, i)
	}
	while (i < text.length) {
		if (c.pseudoElement) throw new SelectorUnfit('something after a pseudo-element')
		const ch = text.charAt(i)
		let j: number
		if (ch === '.' || ch === '#') {
			j = readIdent(text, i + 1)
			if (j === i + 1) throw new SelectorUnfit(`an empty name after '${ch}'`)
			c.text += text.slice(i, j)
		} else if (ch === '[') {
			j = skip(text, i)
			const attribute = text.slice(i, j)
			if (/data-node-view-(wrapper|content)/.test(attribute))
				throw new SelectorUnfit('a selector already written for node views')
			c.text += attribute
		} else if (ch === ':' && text.charAt(i + 1) === ':') {
			j = readIdent(text, i + 2)
			if (text.charAt(j) === '(') j = skip(text, j)
			c.pseudoElement = text.slice(i, j)
		} else if (ch === ':') {
			j = readIdent(text, i + 1)
			const name = text.slice(i, j)
			let argument: string | null = null
			if (text.charAt(j) === '(') {
				const end = skip(text, j)
				argument = text.slice(j + 1, end - 1)
				j = end
			}
			if (name.toLowerCase() === ':has') {
				if (ctx.inHas || argument === null) throw new SelectorUnfit(':has() inside :has()')
				const inside = mapList(argument, { ...ctx, inHas: true }, true)
				c.text += `:has(${inside.join(', ')})`
			} else if (argument === null && ONE_COLON_PSEUDO_ELEMENT.test(name)) {
				c.pseudoElement = name
			} else {
				if (argument !== null && SELECTOR_ARGUMENT.test(name)) checkArgument(argument, ctx)
				c.text += text.slice(i, j)
			}
		} else throw new SelectorUnfit(`an unexpected '${ch}'`)
		i = j
	}
	return c
}

// A :not() / :is() / :where() argument stays as written, so a child or sibling combinator in it
// wouldn't reach through a content box, and a :has() in it would go unrewritten. A descendant
// combinator (`p *`, "inside a paragraph") reads the same through a node view.
function checkArgument(argument: string, ctx: Context): void {
	if (/:has\(/i.test(argument)) throw new SelectorUnfit(':has() inside :not(), :is() or :where()')
	for (const item of splitList(argument))
		if (parseSteps(item, ctx, false).some((s) => s.combinator !== '' && s.combinator !== ' '))
			throw new SelectorUnfit('a child or sibling step inside :not(), :is() or :where()')
}

function splitList(text: string): string[] {
	const out: string[] = []
	let start = 0
	for (let i = 0; i < text.length;) {
		if (text.charAt(i) === ',') {
			out.push(text.slice(start, i).trim())
			start = ++i
		} else i = skip(text, i)
	}
	out.push(text.slice(start).trim())
	if (out.some((s) => !s)) throw new SelectorUnfit('an empty selector')
	return out
}

function readIdent(text: string, i: number): number {
	let j = i
	while (j < text.length) {
		const ch = text.charAt(j)
		if (ch === '\\') j += 2
		else if (IDENT_CHAR.test(ch)) j++
		else break
	}
	return j
}

// The index just past the escape, string or bracketed run starting at i (else past one char).
function skip(text: string, i: number): number {
	const ch = text.charAt(i)
	if (ch === '\\') return i + 2
	if (ch === '"' || ch === "'") {
		let j = i + 1
		while (j < text.length && text.charAt(j) !== ch) j += text.charAt(j) === '\\' ? 2 : 1
		if (j >= text.length) throw new SelectorUnfit('an unclosed string')
		return j + 1
	}
	if (ch === '(' || ch === '[') {
		const close = ch === '(' ? ')' : ']'
		let j = i + 1
		while (j < text.length && text.charAt(j) !== close) j = skip(text, j)
		if (j >= text.length) throw new SelectorUnfit(`an unclosed '${ch}'`)
		return j + 1
	}
	if (ch === ')' || ch === ']') throw new SelectorUnfit(`an unexpected '${ch}'`)
	return i + 1
}
