import { parse as babelParse } from '@babel/parser'
import { parse, print, types, visit } from 'recast'
import type { Plugin } from 'vite'

// recast's own tree helpers, from the ast-types its trees are made with.
const { builders: b, namedTypes: n } = types

// recast's own TypeScript parser loads @babel/parser without declaring it, so outside this
// workspace it can't find it; recast takes any parser, so it gets ours, with the options it needs
// from Babel (`tokens` above all: without them recast falls back to Esprima, which can't read
// TypeScript).
const typescriptParser = {
	parse: (source: string) =>
		babelParse(source, {
			sourceType: 'module',
			allowImportExportEverywhere: true,
			allowReturnOutsideFunction: true,
			startLine: 1,
			tokens: true,
			plugins: ['typescript'],
		}),
}

export function piniaHMRPlugin(): Plugin {
	return {
		name: 'vite-plugin-pinia-hmr',
		transform(code, id) {
			if (id.includes('/stores/') && id.endsWith('.ts')) {
				const ast = parse(code, {
					parser: typescriptParser,
				})

				let hasHMR = false
				let hasAcceptHMRImport = false
				let piniaImportNode: types.namedTypes.ImportDeclaration | null = null

				// A store that already calls acceptHMRUpdate is left as it is.
				visit(ast, {
					visitImportDeclaration(path) {
						if (path.node.source.value === 'pinia') {
							piniaImportNode = path.node
							path.node.specifiers?.forEach((specifier) => {
								if (
									n.ImportSpecifier.check(specifier)
									&& specifier.imported.name === 'acceptHMRUpdate'
								) {
									hasAcceptHMRImport = true
								}
							})
						}
						this.traverse(path)
					},

					visitCallExpression(path) {
						if (
							n.Identifier.check(path.node.callee)
							&& path.node.callee.name === 'acceptHMRUpdate'
						) {
							hasHMR = true
						}
						this.traverse(path)
					},
				})

				if (!hasHMR) {
					if (!hasAcceptHMRImport && piniaImportNode) {
						piniaImportNode = piniaImportNode as types.namedTypes.ImportDeclaration
						piniaImportNode.specifiers?.push(
							b.importSpecifier(b.identifier('acceptHMRUpdate')),
						)
					} else if (!hasAcceptHMRImport) {
						const importStatement = parse(`import { acceptHMRUpdate } from 'pinia';`, {
							parser: typescriptParser,
						})
						ast.program.body.unshift(importStatement.program.body[0])
					}

					// Each defineStore(…) becomes (() => { const store = defineStore(…); if (import.meta.hot)
					// import.meta.hot.accept(acceptHMRUpdate(store, import.meta.hot)); return store })()
					visit(ast, {
						visitCallExpression(path) {
							if (
								n.Identifier.check(path.node.callee)
								&& path.node.callee.name === 'defineStore'
							) {
								const storeIIFE = b.callExpression(
									b.arrowFunctionExpression(
										[],
										b.blockStatement([
											b.variableDeclaration('const', [
												b.variableDeclarator(
													b.identifier('store'),
													path.node, // The original `defineStore(...)` call
												),
											]),
											b.ifStatement(
												b.identifier('import.meta.hot'),
												b.blockStatement([
													b.expressionStatement(
														b.callExpression(
															b.memberExpression(
																b.memberExpression(
																	b.identifier('import.meta'),
																	b.identifier('hot'),
																),
																b.identifier('accept'),
															),
															[
																b.callExpression(
																	b.identifier('acceptHMRUpdate'),
																	[
																		b.identifier('store'),
																		b.identifier(
																			'import.meta.hot',
																		),
																	],
																),
															],
														),
													),
												]),
											),
											b.returnStatement(b.identifier('store')),
										]),
									),
									[],
								)

								path.replace(storeIIFE)
								// Not into the new node: it holds the same defineStore call, which would be wrapped
								// again and again.
								return false
							}
							this.traverse(path)
							return undefined
						},
					})
				}

				const updatedCode = print(ast).code
				return updatedCode
			}
			return code
		},
	}
}
