import { type Editor } from '@tiptap/core'

/** A built-in block's one name wherever the editor shows it (the breadcrumbs, the pickers, the
 * slash menu, the toolbar's buttons), so each calls it by the same name: the name the project gives
 * it, today its type (`bulletList`). A block that may be a component is named by getBlockName. */
export function getNodeAlias(typeName: string): string {
	return typeName
}

/** Any block's name, as getNodeAlias says: a page component's is its tag, from the editor's own
 * list (componentBlocks.ts), so a site's components are named as the platform's are. */
export function getBlockName(editor: Editor, typeName: string): string {
	const component = editor.storage.componentBlocks.components.find(
		({ uuid }) => uuid === typeName,
	)
	return component?.alias ?? getNodeAlias(typeName)
}

/** A heading's name at one of its levels (`heading 2`), where the level is what's picked. */
export const getHeadingName = (level: number): string => `${getNodeAlias('heading')} ${level}`
