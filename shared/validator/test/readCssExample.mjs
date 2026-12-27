import { parse, tokenize, tokenTypes, walk } from '@eslint/css-tree'

// A CSS example's tree, read as a stylesheet, or as one rule's declarations written without it
// (declarations only), whichever reads with fewer errors; each error with its line in the example.
function read(css) {
	const attempt = (context) => {
		const errors = []
		const tree = parse(css, {
			context,
			positions: true,
			parseCustomProperty: true,
			onParseError: ({ message, line }) => errors.push({ message, line }),
		})
		errors.push(...unclosed(css), ...unnamedVars(tree))
		return { tree, errors }
	}
	const sheet = attempt('stylesheet')
	if (!sheet.errors.length) return sheet
	const declarations = attempt('declarationList')
	const onlyDeclarations = declarations.tree.children
		.toArray()
		.every((node) => node.type === 'Declaration')
	return onlyDeclarations && declarations.errors.length < sheet.errors.length
		? declarations
		: sheet
}

// css-tree closes a block left open at the end without a word, so a missing `}` would pass: the
// braces are counted (as tokens, so none in a string or comment counts).
function unclosed(css) {
	let open = 0
	tokenize(css, (type) => {
		if (type === tokenTypes.LeftCurlyBracket) open++
		if (type === tokenTypes.RightCurlyBracket) open--
	})
	return open > 0 ? [{ message: 'A block has no closing }', line: 1 }] : []
}

// `var()` reads only a custom property: one without its `--` would parse, its name unchecked.
function unnamedVars(tree) {
	const errors = []
	walk(tree, (node) => {
		const [name] =
			node.type === 'Function' && node.name === 'var' ? node.children.toArray() : []
		if (name && !(name.type === 'Identifier' && name.name.startsWith('--')))
			errors.push({ message: 'var() names no custom property', line: node.loc.start.line })
	})
	return errors
}

// What a docs CSS example names, each once, in order: its custom properties (set or read), the
// classes in its selectors and the cascade layers its `@layer` rules name; or why it doesn't parse.
export function readCssExample(css) {
	const { tree, errors } = read(css)
	const properties = new Set()
	const classes = new Set()
	const layers = new Set()
	walk(tree, (node) => {
		if (node.type === 'Declaration' && node.property.startsWith('--'))
			properties.add(node.property)
		if (node.type === 'Identifier' && node.name.startsWith('--')) properties.add(node.name)
		if (node.type === 'ClassSelector') classes.add(node.name)
		if (node.type === 'Layer') layers.add(node.name)
	})
	return { errors, properties: [...properties], classes: [...classes], layers: [...layers] }
}

// The layer order a stylesheet declares: its first `@layer` statement, the one without a block.
export function layerOrder(css) {
	const { tree } = read(css)
	const statement = tree.children
		.toArray()
		.find((node) => node.type === 'Atrule' && node.name === 'layer' && !node.block)
	const layers = []
	if (statement) walk(statement, (node) => node.type === 'Layer' && layers.push(node.name))
	return layers
}
