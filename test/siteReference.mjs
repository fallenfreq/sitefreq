// The site reference, docs/site-reference.md, made by `pnpm docs:lists` from the platform's public
// client entry (client/src/index.ts), what a site can import: the entry's groups, each a `//`
// comment heading its exports, as Vue's own entry groups its exports; each export's `/** */`
// comment, as TypeScript reads it; and a component's props, slots and events, as Vue's
// vue-component-meta reads them. An interface's own fields are listed; a type alias is described
// in words, as its fields are mostly a library's (SiteRoute's are Vue Router's).
import { dirname, resolve } from 'node:path'
import { format, resolveConfig } from 'prettier'
import ts from 'typescript'
import { createChecker } from 'vue-component-meta'
import { wrap } from './themeDocs.mjs'

export const SITE_REFERENCE_PAGE = 'docs/site-reference.md'
const ENTRY = 'client/src/index.ts'
const CONFIG = 'client/tsconfig.app.json'
const REGION = /<!-- begin site reference -->\n[\s\S]*?<!-- end site reference -->/
const KINDS = new Map([
	[ts.SyntaxKind.InterfaceDeclaration, 'interface'],
	[ts.SyntaxKind.TypeAliasDeclaration, 'type'],
	[ts.SyntaxKind.FunctionDeclaration, 'function'],
])

const doc = (symbol, checker) =>
	ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim()

// A prop's type: a list of fixed values by its values (`1 | 2 | 3`, not ButtonLoudness, which a
// site can't look up), else as the tool prints it; an optional prop's without `undefined`.
const LITERAL = /^(".*"|-?\d+(\.\d+)?)$/
function propType({ type, schema }) {
	const values =
		typeof schema === 'object' && schema.kind === 'enum'
			? schema.schema.filter((one) => one !== 'undefined')
			: []
	if (values.length && values.every((one) => typeof one === 'string' && LITERAL.test(one)))
		return values.join(' | ')
	return type.replace(/ \| undefined$/, '')
}

// What one export is: a component, read by Vue's tool, or else read by TypeScript.
function component(path, name, vue) {
	const meta = vue.getComponentMeta(path, name)
	return {
		kind: 'component',
		description: meta.description?.trim() ?? '',
		props: meta.props
			.filter((prop) => !prop.global)
			.map((prop) => ({
				name: prop.name,
				type: propType(prop),
				required: prop.required,
				// No default is the same as leaving it out.
				default: prop.default === 'undefined' ? undefined : prop.default,
				description: prop.description.trim(),
			})),
		slots: meta.slots.map(({ name, description }) => ({
			name,
			description: description.trim(),
		})),
		events: meta.events.map(({ name, description }) => ({
			name,
			description: description.trim(),
		})),
	}
}

// A function as its caller sees it, written as its code writes it, so it keeps the names its
// types have (StartedSiteSettings) and its defaults, which the checker's would lose; the return
// type from the checker where the code leaves it out. An arrow function is written as a function.
function signature(fn, name, checker) {
	const text = fn.getSourceFile().text
	const start = ts.isArrowFunction(fn) ? fn.getStart() : (fn.modifiers?.end ?? fn.getStart())
	const close = text.indexOf(')', fn.parameters.end) + 1
	const head = text.slice(start, fn.type ? fn.type.end : close).trim()
	const written = ts.isArrowFunction(fn) ? `function ${name}${head}` : head
	if (fn.type) return written
	const returns = checker.getReturnTypeOfSignature(checker.getSignatureFromDeclaration(fn))
	return `${written}: ${checker.typeToString(returns, undefined, ts.TypeFormatFlags.NoTruncation)}`
}

function declared(symbol, checker) {
	const declaration = symbol.declarations?.[0]
	if (!declaration) return undefined
	const arrow =
		ts.isVariableDeclaration(declaration)
		&& declaration.initializer
		&& ts.isArrowFunction(declaration.initializer)
	const kind = arrow ? 'function' : (KINDS.get(declaration.kind) ?? 'constant')
	const entry = { kind, description: doc(symbol, checker) }
	// A function with overloads is called by them.
	if (arrow) entry.signature = signature(declaration.initializer, symbol.name, checker)
	else if (kind === 'function') {
		const overloads = symbol.declarations.filter((one) => !one.body)
		entry.signature = (overloads.length ? overloads : [declaration])
			.map((one) => signature(one, symbol.name, checker))
			.join('\n')
	}
	if (ts.isInterfaceDeclaration(declaration)) {
		entry.fields = declaration.members.map((member) => ({
			name: member.name.getText(),
			type: member.type?.getText() ?? '',
			required: !member.questionToken,
			description: doc(checker.getSymbolAtLocation(member.name), checker),
		}))
		entry.extends = (declaration.heritageClauses ?? []).flatMap((clause) =>
			clause.types.map((type) => type.getText()),
		)
	}
	return entry
}

// The `//` line directly above an export, with a blank line before it, is a group's heading. Any
// other comment there is a problem: a note above one export would otherwise start a group.
function heading(statement, text) {
	const comments = ts.getLeadingCommentRanges(text, statement.pos) ?? []
	const last = comments.at(-1)
	if (!last || text.slice(last.end, statement.getStart()) !== '\n') return {}
	const line = text.slice(last.pos, last.end)
	const before = text.slice(comments.at(-2)?.end ?? statement.pos, last.pos)
	const isHeading =
		last.kind === ts.SyntaxKind.SingleLineCommentTrivia
		&& !line.startsWith('///')
		&& (before.match(/\n/g)?.length ?? 0) >= 2
	return isHeading
		? { title: line.slice(2).trim() }
		: { problem: 'a comment above it that is no heading (one // line, a blank line before it)' }
}

const FORM =
	'not read: export it as `export { … } from` a .ts file, or a component as `default` from its .vue file, under a heading'

export function loadSiteReference(root) {
	const entryFile = resolve(root, ENTRY)
	const config = ts.getParsedCommandLineOfConfigFile(
		resolve(root, CONFIG),
		{},
		{
			...ts.sys,
			onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
				throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
			},
		},
	)
	const program = ts.createProgram({ rootNames: [entryFile], options: config.options })
	const checker = program.getTypeChecker()
	const source = program.getSourceFile(entryFile)
	const vue = createChecker(resolve(root, CONFIG), { schema: true })
	const groups = []
	const problems = []
	// Every name the entry exports, whatever its form: each must be read below.
	const unread = new Set(
		checker.getExportsOfModule(checker.getSymbolAtLocation(source)).map((one) => one.name),
	)
	for (const statement of source.statements) {
		const elements =
			ts.isExportDeclaration(statement)
			&& statement.moduleSpecifier
			&& statement.exportClause
			&& ts.isNamedExports(statement.exportClause)
				? statement.exportClause.elements
				: []
		if (!elements.length) continue
		const { title, problem } = heading(statement, source.text)
		if (title) groups.push({ title, entries: [] })
		const from = statement.moduleSpecifier.text
		for (const element of elements) {
			const name = element.name.text
			if (problem) problems.push(`${name}: ${problem}`)
			if (!groups.length) continue
			const imported = element.propertyName?.text ?? name
			const found = !from.endsWith('.vue')
				? declared(
						checker.getAliasedSymbol(checker.getSymbolAtLocation(element.name)),
						checker,
					)
				: imported === 'default'
					? component(resolve(dirname(entryFile), from), imported, vue)
					: undefined
			if (!found) continue
			groups.at(-1).entries.push({ name, ...found })
			unread.delete(name)
		}
	}
	for (const name of unread) problems.push(`${name}: ${FORM}`)
	return { groups, problems }
}

// What isn't documented: an export the generator can't read or place in a group, or an export, prop, slot or field with no
// `/** */` comment. Not an event: vue-component-meta 3 reads no event's comment, however it's
// written, so a component's own comment says what its events mean.
export function siteReferenceProblems({ groups, problems: unread }) {
	const problems = [...unread]
	for (const { entries } of groups)
		for (const entry of entries) {
			if (!entry.description) problems.push(`${entry.name}: no /** */ comment`)
			for (const part of ['props', 'slots', 'fields'])
				for (const { name, description } of entry[part] ?? [])
					if (!description)
						problems.push(`${entry.name}: its ${part} ${name} has no /** */ comment`)
		}
	return problems
}

// Code as Markdown writes it: in backticks, or double ones around code that has its own
// (SiteRoute's template-literal types).
const code = (text) => (text.includes('`') ? `\`\` ${text} \`\`` : `\`${text}\``)

// Words wrapped as wrap does, never inside a code span: a span broken across lines can start a
// line with a character Markdown reads otherwise (`|`).
const KEEP = '\u0000'
const wrapped = (text, first, lead) =>
	wrap(
		text
			.replace(/\s+/g, ' ')
			.replace(/`` .*? ``|`[^`]*`/g, (span) => span.replaceAll(' ', KEEP)),
		first,
		lead,
	)
		.join('\n')
		.replaceAll(KEEP, ' ')

const paragraphs = (text) =>
	text
		.split(/\n\s*\n/)
		.map((paragraph) => wrapped(paragraph, '', ''))
		.join('\n\n')

// A prop or field with its type, whether it's required and its default; a slot or event by its
// name alone.
function item({ name, type, required, default: given, description }) {
	const about = type ? [code(type), required ? 'required' : 'optional'] : []
	if (given !== undefined) about.push(`default ${code(given)}`)
	const line = [
		code(name),
		about.length ? ` (${about.join(', ')})` : '',
		description ? `: ${description}` : '',
	].join('')
	return wrapped(line, '- ', '  ')
}

const PARTS = [
	['props', 'Props'],
	['slots', 'Slots'],
	['events', 'Events'],
	['fields', 'Fields'],
]

function section(one) {
	const lines = [`### \`${one.name}\``, '']
	if (one.signature) lines.push('```ts', one.signature, '```', '')
	lines.push(paragraphs(one.description))
	for (const [part, title] of PARTS)
		if (one[part]?.length)
			lines.push('', `**${title}**`, '', ...one[part].map((part_) => item(part_)))
	// An interface's fields are its own; those it extends are on their own entries.
	if (one.extends?.length)
		lines.push('', `And the fields of ${one.extends.map((name) => code(name)).join(', ')}.`)
	return lines.join('\n')
}

function region({ groups }) {
	const made = groups.map(({ title, entries }) =>
		[
			`## ${title}`,
			...entries.toSorted((a, b) => a.name.localeCompare(b.name)).map((one) => section(one)),
		].join('\n\n'),
	)
	return `<!-- begin site reference -->\n\n${made.join('\n\n')}\n\n<!-- end site reference -->`
}

// The page with its entries made again from the code, as Prettier writes it, which formats the
// signatures' code too.
export async function makeSiteReference(root, text, reference) {
	const file = resolve(root, SITE_REFERENCE_PAGE)
	if (!REGION.test(text)) throw new Error(`${SITE_REFERENCE_PAGE} has no site reference markers`)
	const made = text.replace(REGION, () => region(reference))
	return format(made, { ...(await resolveConfig(file)), filepath: file })
}
