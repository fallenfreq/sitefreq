// The site reference, docs/site-reference.md, made by `pnpm docs:lists` from the platform's public
// client entry (client/src/index.ts), what a site can import. TypeDoc writes its TypeScript exports
// (typedoc.config.js), grouped by kind, and checks each has its comments. Vue's
// vue-component-meta reads its components, which TypeDoc can't, and whose exports are `@hidden`
// from it. Prettier writes the page.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { format, resolveConfig } from 'prettier'
import { Application, Logger, LogLevel, TSConfigReader, TypeDocReader } from 'typedoc'
import ts from 'typescript'
import { createChecker } from 'vue-component-meta'

export const SITE_REFERENCE_PAGE = 'docs/site-reference.md'
const ENTRY = 'client/src/index.ts'
const CONFIG = 'client/tsconfig.app.json'
const REGION = /<!-- begin site reference -->\n[\s\S]*?<!-- end site reference -->/

// TypeDoc's warnings and errors, kept as the reference's problems instead of printed; TypeDoc
// still counts them.
class Problems extends Logger {
	messages = []
	log(message, level) {
		super.log(message, level)
		if (level >= LogLevel.Warn) this.messages.push(message)
	}
}

const SETTINGS = 'typedoc.config.js'

// The code part: TypeDoc's page, and the names it documents. Without a page, TypeDoc failed: its
// problems say why.
async function typedoc(root) {
	const app = await Application.bootstrapWithPlugins(
		{ options: resolve(root, SETTINGS), logLevel: 'Warn' },
		[new TypeDocReader(), new TSConfigReader()],
	)
	// Settings it can't read are reported as it loads them, before a logger of ours can take over.
	if (app.logger.hasErrors() || app.logger.hasWarnings())
		return { names: [], markdown: '', problems: [`${SETTINGS}: TypeDoc can't read it (above)`] }
	const logger = new Problems()
	app.logger = logger
	const project = await app.convert()
	if (!project) return { names: [], markdown: '', problems: logger.messages }
	app.validate(project)
	// TypeDoc counts a comment holding only tags as documented; an entry needs its words.
	const comment = (one) => one.comment ?? one.signatures?.[0]?.comment
	const ours = [
		...(project.children ?? [])
			.filter((one) => !comment(one)?.summary.some(({ text }) => text.trim()))
			.map(({ name }) => `${name}: no words in its /** */ comment`),
		// Categories reorder the page, and the plugin's anchors then miss (typedoc.config.js).
		...[project, ...(project.groups ?? [])]
			.flatMap(({ categories }) => categories ?? [])
			.filter(({ title }) => title !== app.options.getValue('defaultCategory'))
			.flatMap(({ children }) => children)
			.map(({ name }) => `${name}: no @category, as it reorders the page and its links miss`),
	]
	const out = mkdtempSync(join(tmpdir(), 'site-reference-'))
	try {
		app.options.setValue('out', out)
		await app.generateOutputs(project)
		const page = join(out, app.options.getValue('entryFileName'))
		const markdown = existsSync(page) ? readFileSync(page, 'utf8') : ''
		// Gathered after writing, which reports problems of its own.
		const problems = [...logger.messages, ...ours]
		if (!markdown) problems.push(`${SETTINGS}: TypeDoc wrote no page`)
		return { names: project.children?.map(({ name }) => name) ?? [], markdown, problems }
	} finally {
		rmSync(out, { recursive: true, force: true })
	}
}

// The entry's exports, as TypeScript reads them, and which are components: a `.vue` file's
// default export.
function entryExports(root) {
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
	// Settings that didn't load (packages not installed here) read every component as empty.
	if (config.errors.length) {
		const messages = config.errors.map((one) =>
			ts.flattenDiagnosticMessageText(one.messageText, '\n'),
		)
		throw new Error(`${CONFIG} can't load: run pnpm install in this checkout`, {
			cause: messages,
		})
	}
	const entryFile = resolve(root, ENTRY)
	const program = ts.createProgram({ rootNames: [entryFile], options: config.options })
	const checker = program.getTypeChecker()
	const source = program.getSourceFile(entryFile)
	const names = checker
		.getExportsOfModule(checker.getSymbolAtLocation(source))
		.map(({ name }) => name)
	const components = []
	const problems = []
	for (const statement of source.statements) {
		if (!ts.isExportDeclaration(statement) || !statement.moduleSpecifier) continue
		const from = statement.moduleSpecifier.text
		if (!from.endsWith('.vue')) continue
		const elements =
			statement.exportClause && ts.isNamedExports(statement.exportClause)
				? statement.exportClause.elements
				: []
		for (const element of elements) {
			if (element.propertyName?.text === 'default')
				components.push({
					name: element.name.text,
					path: resolve(dirname(entryFile), from),
				})
			else
				problems.push(
					`${element.name.text}: export a component as \`default\` from its .vue file`,
				)
		}
	}
	return { names, components, problems }
}

// A prop's type, as TypeScript has it: a list of fixed values by its values (`1 | 2 | 3`, not
// ButtonLoudness, which a site can't look up), and without `undefined`, which Vue's tool adds to
// every optional prop whether it takes it or not (the page says so). `null` stays.
function propType(type, checker) {
	const parts = (type.isUnion() ? type.types : [type]).filter(
		(one) => !(one.flags & ts.TypeFlags.Undefined),
	)
	const nullable = parts.some((one) => one.flags & ts.TypeFlags.Null)
	const values = parts.filter((one) => !(one.flags & ts.TypeFlags.Null))
	const written = values.every((one) => one.isStringLiteral() || one.isNumberLiteral())
		? values.map((one) => checker.typeToString(one)).join(' | ')
		: checker.typeToString(
				checker.getNonNullableType(type),
				undefined,
				ts.TypeFormatFlags.NoTruncation,
			)
	return nullable ? `${written} | null` : written
}

function component({ name, path }, vue, checker) {
	const meta = vue.getComponentMeta(path, 'default')
	return {
		name,
		description: meta.description?.trim() ?? '',
		props: meta.props
			.filter((prop) => !prop.global)
			.map((prop) => ({
				name: prop.name,
				type: propType(prop.rawType, checker),
				required: prop.required,
				// No default is the same as leaving it out.
				default: prop.default === 'undefined' ? undefined : prop.default,
				description: prop.description.trim(),
			})),
		slots: meta.slots.map(({ name: slot, description }) => ({
			name: slot,
			description: description.trim(),
		})),
		events: meta.events.map(({ name: event, description }) => ({
			name: event,
			description: description.trim(),
		})),
	}
}

export async function loadSiteReference(root) {
	const entry = entryExports(root)
	const code = await typedoc(root)
	// Without TypeDoc's page, its problems are the only ones worth reading.
	if (!code.markdown) return { markdown: '', components: [], problems: code.problems }
	const vue = createChecker(resolve(root, CONFIG), { rawType: true })
	const checker = vue.getProgram().getTypeChecker()
	const components = entry.components.map((one) => component(one, vue, checker))
	// Each export is on the page once: TypeDoc's, or a component's.
	const placed = new Set([...code.names, ...components.map(({ name }) => name)])
	const problems = [
		...entry.problems,
		...code.problems,
		...entry.names
			.filter((name) => !placed.has(name))
			.map((name) => `${name}: on neither part of the reference (@hidden, and no component)`),
		...components
			.filter(({ name }) => code.names.includes(name))
			.map(({ name }) => `${name}: a component, so its export is @hidden from TypeDoc`),
	]
	return { markdown: code.markdown, components, problems }
}

// What isn't documented: TypeDoc's problems, an export on neither part, or a component, prop or
// slot with no `/** */` comment. Not an event: vue-component-meta 3 reads no event's comment,
// however it's written, so a component's own comment says what its events mean.
export function siteReferenceProblems({ components, problems: found }) {
	const problems = [...found]
	for (const entry of components) {
		if (!entry.description) problems.push(`${entry.name}: no /** */ comment`)
		for (const part of ['props', 'slots'])
			for (const { name, description } of entry[part])
				if (!description)
					problems.push(`${entry.name}: its ${part} ${name} has no /** */ comment`)
	}
	return problems
}

// Code as Markdown writes it: in backticks, or double ones around code that has its own
// (a template-literal type).
const code = (text) => (text.includes('`') ? `\`\` ${text} \`\`` : `\`${text}\``)

// A prop with its type, whether it's required and its default; a slot or event by its name alone.
function item({ name, type, required, default: given, description }) {
	const about = type ? [code(type), required ? 'required' : 'optional'] : []
	if (given !== undefined) about.push(`default ${code(given)}`)
	return [
		'- ',
		code(name),
		about.length ? ` (${about.join(', ')})` : '',
		description ? `: ${description}` : '',
	].join('')
}

const PARTS = [
	['props', 'Props'],
	['slots', 'Slots'],
	['events', 'Events'],
]

function section(one) {
	const lines = [`### ${one.name}`, '', one.description]
	for (const [part, title] of PARTS)
		if (one[part].length)
			lines.push('', `**${title}**`, '', ...one[part].map((each) => item(each)))
	return lines.join('\n')
}

// Vue's tool reports every optional prop as taking `undefined`; under exact optional types only
// some do, which it can't tell.
const OPTIONAL =
	"An optional prop's type is shown without `undefined`. Whether it also takes `undefined` passed "
	+ "on purpose (`:size=\"undefined\"`) isn't shown, as Vue's component tool doesn't report it: "
	+ "the component's own declaration says, and the type check refuses it where it can't."

function region({ markdown, components }) {
	// Between entries, a rule, as TypeDoc's part has.
	const entries = components
		.toSorted((a, b) => a.name.localeCompare(b.name))
		.map((one) => section(one))
		.join('\n\n---\n\n')
	const made = `${markdown.trim()}\n\n## Components\n\n${OPTIONAL}\n\n${entries}`
	return `<!-- begin site reference -->\n\n${made}\n\n<!-- end site reference -->`
}

// The page with its entries made again from the code, as Prettier writes it with the repo's
// settings, as the commit step and editors do.
export async function makeSiteReference(root, text, reference) {
	const file = resolve(root, SITE_REFERENCE_PAGE)
	if (!REGION.test(text)) throw new Error(`${SITE_REFERENCE_PAGE} has no site reference markers`)
	const made = text.replace(REGION, () => region(reference))
	return format(made, { ...(await resolveConfig(file)), filepath: file })
}
