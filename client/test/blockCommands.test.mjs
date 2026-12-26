// From client/: pnpm test. The editor's block commands are copies of TipTap's
// (src/editor/extensions/blockCommands/blockCommands.ts), so a TipTap upgrade can't go through
// without someone told to diff them. It fires on every upgrade, changed or not, and covers only
// the copied files: a change in what they call passes it, and is caught only by the editor's
// checks.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { COPIED_FROM_TIPTAP } from '../src/editor/extensions/blockCommands/blockCommands.ts'

const installed = JSON.parse(
	readFileSync(new URL('../node_modules/@tiptap/core/package.json', import.meta.url), 'utf8'),
).version

test("the block commands are copies of the installed TipTap's", () => {
	const { version, files } = COPIED_FROM_TIPTAP
	const diffs = Object.entries(files).map(
		([name, paths]) =>
			`  npm diff --diff=${name}@${version} --diff=${name}@${installed} ${paths.join(' ')}`,
	)
	assert.equal(
		installed,
		version,
		[
			`@tiptap/core is ${installed}, but the block commands are copies of ${version}'s.`,
			'Diff the copied files, bring any change into src/editor/extensions/blockCommands/',
			'(and the typing shortcuts in contentExtensions.ts and codeBlockExtension.ts), then',
			`set COPIED_FROM_TIPTAP's version to ${installed}:`,
			...diffs,
		].join('\n'),
	)
})
