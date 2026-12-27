// TipTap's commands that change and split blocks, as our own: a site installing Sitefreq never
// gets a pnpm patch (pnpm applies only the installing project's), so the changes our blocks need
// live in these copies. Blocks keep their own settings (id, class, style) when Enter splits them
// and when their type changes, and toggleList also changes a list selected as a whole. Each
// copy's comments say where it differs from TipTap's; drop a difference once TipTap does it
// itself or has an option for it.
//
// Each replaces TipTap's command of the same name: TipTap merges extensions' commands in order, a
// later one winning, its own come first, and every caller (the Enter key, toggleHeading,
// toggleBulletList) reaches them by name. Copied from TipTap (MIT, LICENSE.md here) at the
// version below: clearNodes, setNode, toggleNode, splitBlock, splitListItem, toggleList with its
// list-conversion helpers, and textblockTypeInputRule, which Heading's and CodeBlock's typing
// shortcuts use (contentExtensions.ts, codeBlockExtension.ts). Each TipTap upgrade diffs the files below against
// the new version and brings changes in; test/blockCommands.test.mjs fails until it's done.
import { Extension } from '@tiptap/core'
import { clearNodes, setNode, toggleNode } from './setNode'
import { splitBlock, splitListItem } from './splitBlock'
import { toggleList } from './toggleList'

export const COPIED_FROM_TIPTAP: {
	readonly version: string
	readonly files: Readonly<Record<string, readonly string[]>>
} = {
	version: '3.35.3',
	files: {
		'@tiptap/core': [
			'src/commands/clearNodes.ts',
			'src/commands/setNode.ts',
			'src/commands/toggleNode.ts',
			'src/commands/splitBlock.ts',
			'src/commands/splitListItem.ts',
			'src/commands/toggleList.ts',
			'src/commands/utils',
			'src/inputRules/textblockTypeInputRule.ts',
		],
		'@tiptap/extension-heading': ['src/heading.ts'],
		'@tiptap/extension-code-block': ['src/code-block.ts'],
	},
}

export const BlockCommands = Extension.create({
	name: 'blockCommands',
	addCommands: () => ({ clearNodes, setNode, toggleNode, splitBlock, splitListItem, toggleList }),
})
